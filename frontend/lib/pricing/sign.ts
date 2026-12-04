/** Хаягийн текстийн үсгийн тоо: үсэг, тоо, & @ # № — зай, цэг, таслал, зураас тооцогдохгүй */
export function countLetters(text: string) {
  return (text.match(/[\p{L}\p{N}&@#№]/gu) || []).length
}
