import winkNLP from 'wink-nlp'
import model from 'wink-eng-lite-web-model'
import nlpCompromise from 'compromise'
// @ts-ignore
import speechPlugin from 'compromise-speech'

nlpCompromise.extend(speechPlugin)

const nlp = winkNLP(model as any)
const its = nlp.its

export interface Token {
  text: string
  pos: string
  lemma: string
}

export function expandContractions(sentence: string): string {
  try {
    return (nlpCompromise(sentence) as any).contractions().expand().text()
  } catch {
    return sentence
  }
}

export function contractSpeech(sentence: string): string {
  try {
    let result = (nlpCompromise(sentence) as any).contractions().contract().text()
    // Informal reductions — only apply before a verb
    result = result
      .replace(/going to ([a-z])/g, 'gonna $1')
      .replace(/want to ([a-z])/g, 'wanna $1')
      .replace(/have to ([a-z])/g, 'hafta $1')
    return result
  } catch {
    return sentence
  }
}

export function getPOSTags(sentence: string): Token[] {
  try {
    const doc = nlp.readDoc(sentence)
    return (doc.tokens().out(its.detail) as any[]).map((t: any) => ({
      text: t.value,
      pos: t.pos ?? 'X',
      lemma: t.lemma ?? t.value,
    }))
  } catch {
    // Fallback: return words with unknown POS
    return sentence.split(/\s+/).map(w => ({ text: w, pos: 'X', lemma: w }))
  }
}
