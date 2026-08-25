const isIterable = (obj: object): obj is Iterable<unknown> =>
  Symbol.iterator in obj

const hasIterableEntries = (
  value: Iterable<unknown>,
): value is Iterable<unknown> & {
  entries(): Iterable<[unknown, unknown]>
} =>
  // HACK: avoid checking entries type
  'entries' in value

const compareEntries = (
  valueA: { entries(): Iterable<[unknown, unknown]> },
  valueB: { entries(): Iterable<[unknown, unknown]> },
) => {
  // Materialize entries instead of routing through `new Map(entries)`, which
  // would dedupe legitimately repeated keys (e.g. URLSearchParams 'a=1&a=2').
  const entriesA = valueA instanceof Map ? [...valueA] : [...valueA.entries()]
  const entriesB = valueB instanceof Map ? [...valueB] : [...valueB.entries()]
  if (entriesA.length !== entriesB.length) {
    return false
  }
  // Order-independent multiset match so Map/Set and object-key ordering
  // differences still compare equal.
  const usedB = new Array(entriesB.length).fill(false)
  for (const [keyA, valA] of entriesA) {
    let found = false
    for (let i = 0; i < entriesB.length; i++) {
      if (usedB[i]) continue
      const [keyB, valB] = entriesB[i]!
      if (Object.is(keyA, keyB) && Object.is(valA, valB)) {
        usedB[i] = true
        found = true
        break
      }
    }
    if (!found) {
      return false
    }
  }
  return true
}

// Ordered iterables
const compareIterables = (
  valueA: Iterable<unknown>,
  valueB: Iterable<unknown>,
) => {
  const iteratorA = valueA[Symbol.iterator]()
  const iteratorB = valueB[Symbol.iterator]()
  let nextA = iteratorA.next()
  let nextB = iteratorB.next()
  while (!nextA.done && !nextB.done) {
    if (!Object.is(nextA.value, nextB.value)) {
      return false
    }
    nextA = iteratorA.next()
    nextB = iteratorB.next()
  }
  return !!nextA.done && !!nextB.done
}

export function shallow<T>(valueA: T, valueB: T): boolean {
  if (Object.is(valueA, valueB)) {
    return true
  }
  if (
    typeof valueA !== 'object' ||
    valueA === null ||
    typeof valueB !== 'object' ||
    valueB === null
  ) {
    return false
  }
  if (Object.getPrototypeOf(valueA) !== Object.getPrototypeOf(valueB)) {
    return false
  }
  if (isIterable(valueA) && isIterable(valueB)) {
    if (hasIterableEntries(valueA) && hasIterableEntries(valueB)) {
      return compareEntries(valueA, valueB)
    }
    return compareIterables(valueA, valueB)
  }
  // assume plain objects
  return compareEntries(
    { entries: () => Object.entries(valueA) },
    { entries: () => Object.entries(valueB) },
  )
}
