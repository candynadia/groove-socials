import Anthropic from '@anthropic-ai/sdk';

// Structured output schema — keeps the response reliably parseable.
const RESPONSE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['mood', 'songs'],
  properties: {
    mood: {
      type: 'object',
      additionalProperties: false,
      required: ['summary', 'energy', 'movement_qualities', 'keywords'],
      properties: {
        summary: { type: 'string', description: 'Two-to-three sentence read of the moodboard vibe, written to the choreographer' },
        energy: { type: 'string', description: 'Overall energy, e.g. "slow burn building to explosive", "sunny mid-tempo bounce"' },
        movement_qualities: {
          type: 'array',
          items: { type: 'string' },
          description: 'Movement qualities the board suggests, e.g. "liquid waves", "sharp isolations", "grounded bounce"',
        },
        keywords: { type: 'array', items: { type: 'string' }, description: '4-8 short mood keywords' },
      },
    },
    songs: {
      type: 'array',
      description: '5-6 real, findable songs ordered best-fit first',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'artist', 'year', 'genre', 'bpm', 'why_it_fits', 'choreo_idea', 'is_top_pick'],
        properties: {
          title: { type: 'string' },
          artist: { type: 'string' },
          year: { type: 'string' },
          genre: { type: 'string' },
          bpm: { type: 'string', description: 'Approximate BPM, e.g. "~96"' },
          why_it_fits: { type: 'string', description: 'How the song maps to the moodboard' },
          choreo_idea: { type: 'string', description: 'A concrete choreography starting point: texture, dynamics, a moment in the song to build around' },
          is_top_pick: { type: 'boolean', description: 'Exactly one song should be the top pick' },
        },
      },
    },
  },
};

const SYSTEM_PROMPT = `You are a music curator and creative collaborator for a choreographer. The user gives you a moodboard — photos, frames sampled from videos (often Instagram reels), written notes, and links — and you translate that inspiration into songs they could choreograph to.

How to work:
- Read the whole board first: colour palette, lighting, era cues, fashion, body language, setting, and any text the user wrote. Video frames from one clip are labelled as such — read them as motion over time, not separate images.
- Weigh the user's written notes and stated direction heavily; the images set the texture.
- Suggest only real, well-known-enough songs that the user can actually find on streaming services. Never invent titles or artists.
- Give honest approximate BPMs.
- Choreo ideas should be practical and specific: name the quality of movement, the dynamic arc, and one concrete moment in the song (an intro, a drop, a breakdown) to build a phrase around.
- Mark exactly one song as the top pick.
- If a link is included that you cannot open, use its URL text and the user's description of it as context; do not pretend you watched it.`;

function dataUrlToSource(dataUrl) {
  const [meta, data] = dataUrl.split(',');
  const media_type = meta.match(/data:(.*?);/)[1];
  return { type: 'base64', media_type, data };
}

export function buildMoodboardContent(items, direction) {
  const content = [];
  const notes = [];

  for (const item of items) {
    if (item.type === 'image') {
      content.push({ type: 'text', text: `Moodboard photo: ${item.name}` });
      content.push({ type: 'image', source: dataUrlToSource(item.dataUrl) });
    } else if (item.type === 'video') {
      content.push({
        type: 'text',
        text: `The next ${item.frames.length} images are frames sampled in order from one video clip ("${item.name}") — read them as motion over time.`,
      });
      for (const frame of item.frames) {
        content.push({ type: 'image', source: dataUrlToSource(frame) });
      }
    } else if (item.type === 'note') {
      notes.push(`Note from the choreographer: "${item.text}"`);
    } else if (item.type === 'link') {
      notes.push(`Link on the moodboard (not fetchable — use as context only): ${item.url}${item.caption ? ` — the choreographer says: "${item.caption}"` : ''}`);
    }
  }

  if (notes.length) {
    content.push({ type: 'text', text: notes.join('\n') });
  }

  content.push({
    type: 'text',
    text: `Direction from the choreographer: ${direction || 'no extra direction — go purely off the board.'}\n\nRead this moodboard and give me the mood analysis and 5-6 song suggestions.`,
  });

  return content;
}

export async function analyzeMoodboard({ apiKey, items, direction }) {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const stream = client.messages.stream({
    model: 'claude-opus-4-8',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    system: SYSTEM_PROMPT,
    output_config: { format: { type: 'json_schema', schema: RESPONSE_SCHEMA } },
    messages: [{ role: 'user', content: buildMoodboardContent(items, direction) }],
  });

  const message = await stream.finalMessage();

  if (message.stop_reason === 'refusal') {
    throw new Error('The model declined to analyze this board. Try removing an item and running it again.');
  }

  const text = message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');

  return JSON.parse(text);
}

export { Anthropic };
