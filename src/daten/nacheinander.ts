const inArbeit = new Map<string, Promise<void>>()

/** Führt Aufgaben mit demselben Schlüssel nacheinander aus, ähnlich wie `synchronized` in Java. */
export function nacheinander<T>(schluessel: string, aufgabe: () => Promise<T>): Promise<T> {
  const lauf = (inArbeit.get(schluessel) ?? Promise.resolve()).then(aufgabe)
  const ende = lauf.then(() => undefined, () => undefined).then(() => { if (inArbeit.get(schluessel) === ende) inArbeit.delete(schluessel) })
  inArbeit.set(schluessel, ende)
  return lauf
}
