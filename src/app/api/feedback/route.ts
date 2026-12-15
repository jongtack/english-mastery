import { streamText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';

const google = createGoogleGenerativeAI({
  apiKey: process.env.GEMINI_API_KEY,
});

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { topic, englishText, conversationHistory, style, vocabData } = await req.json();
    
    const isConversation = style === 'Conversation';
    const isVocabulary = style === 'Vocabulary';
    const isDiary = style === 'Diary';
    
    let userContentToEvaluate = '';
    
    if (isConversation && conversationHistory && Array.isArray(conversationHistory)) {
      const bMessages = conversationHistory.filter(msg => msg.role === 'User').map(msg => msg.text);
      if (bMessages.length === 0) {
        return new Response(JSON.stringify({ error: 'No user messages to evaluate' }), { status: 400 });
      }
      userContentToEvaluate = `Here is the full conversation. You played 'AI' and the user played 'User'.\n` + 
                              conversationHistory.map(msg => `${msg.role}: ${msg.text}`).join('\n') + 
                              `\n\nPlease evaluate ONLY the user's ('User') responses.`;
    } else if (isVocabulary && vocabData) {
      if (!englishText) {
        return new Response(JSON.stringify({ error: 'Invalid payload' }), { status: 400 });
      }
      userContentToEvaluate = `Target Vocabulary Word: "${vocabData.word}" (${vocabData.meaning})\n` +
                              `Korean Sentence Prompt to Translate/Write: "${vocabData.koreanPrompt}"\n` +
                              `User's English Sentence:\n"${englishText}"`;
    } else if (isDiary) {
      if (!englishText) {
        return new Response(JSON.stringify({ error: 'Invalid payload' }), { status: 400 });
      }
      userContentToEvaluate = `User's English Diary Entry:\n"${englishText}"`;
    } else {
      if (!topic || !englishText) {
        return new Response(JSON.stringify({ error: 'Invalid payload' }), { status: 400 });
      }
      userContentToEvaluate = `User's English Text:\n"${englishText}"`;
    }

    const exampleInstruction = isConversation 
      ? "Provide a high-quality example of how native speakers might casually converse about this topic. The example MUST be formatted as a short dialogue (AI: ... User: ...) of no more than 10 lines."
      : isVocabulary
      ? `Provide 1 or 2 natural, high-quality native English sentences that accurately translate the Korean prompt ("${vocabData?.koreanPrompt || ''}") using the word "${vocabData?.word || ''}".`
      : isDiary
      ? "Provide a fully corrected and naturally polished native-like English version of the user's diary entry, preserving all of their original events, feelings, and intended meaning."
      : "Provide a high-quality example of how a native speaker might write about this topic. The example MUST be a single paragraph of no more than 10 sentences.";

    const prompt = `You are an expert English tutor. ${isDiary ? 'The user has written a free-form personal diary entry in English.' : `The user has participated in an English writing exercise based on the following topic:\n    Topic: "${topic}"`}
    Style: "${style || 'Essay'}"

    ${userContentToEvaluate}
    
    Your task is to evaluate ${isDiary ? 'and proofread' : ''} the user's English.
    ${isConversation 
      ? 'Focus specifically on natural, everyday spoken English, idioms, and casual conversational flow of the user.' 
      : isVocabulary 
      ? `Focus specifically on whether the user accurately translated the Korean prompt ("${vocabData?.koreanPrompt || ''}") and used the target vocabulary word ("${vocabData?.word || ''}") with the correct part of speech, nuance, collocation, and grammar.`
      : isDiary
      ? 'Focus specifically on English proofreading and correction: fix grammar, tense consistency, articles/prepositions, awkward literal translations, and suggest more natural everyday diary expressions while keeping the user\'s original story and voice.'
      : 'Focus on overall quality, grammar, and natural phrasing.'}

    1. Provide a score from 0 to 100 representing the overall quality.
    2. Provide detailed ${isDiary ? 'sentence-by-sentence corrections and tips to make their diary sound more natural (grammar fixes, better vocabulary, natural phrasing)' : 'tips to improve their text (grammar corrections, better vocabulary, natural phrasing)'}. Write this feedback in Korean.
    3. ${exampleInstruction}
    
    Return your response EXACTLY in the following format, preserving the tags. Do not use markdown code blocks or json.

---SCORE---
[Number between 0 and 100]

---FEEDBACK---
[Detailed explanation, grammar corrections, and tips for better expressions. Write this feedback in Korean. Use clean, properly paired Markdown bold (**...**) without stray, nested, or unbalanced asterisks. NEVER wrap English sentences in backticks (\`...\`), code blocks, or 4-space indentation — use plain quotes ("...") instead.]

---EXAMPLE---
[${isConversation ? 'A high-quality, native-like dialogue example for the given topic. Max 10 lines.' : isVocabulary ? 'High-quality model English sentence(s) translating the Korean prompt using the target word.' : isDiary ? 'A naturally corrected and polished native-like version of the user\'s diary entry.' : 'A high-quality, native-like example of writing for the given topic. MUST be exactly 1 paragraph and 10 sentences or fewer.'}]
    `;

    const result = await streamText({
      model: google('gemini-3.6-flash'),
      prompt,
    });

    return result.toTextStreamResponse();

  } catch (error: unknown) {
    console.error('Error in feedback API:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), { status: 500 });
  }
}
