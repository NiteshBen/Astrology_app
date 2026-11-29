export function cityBucket(name) {
  const initial = name.toLowerCase().charAt(0)
  return /^[a-z]$/.test(initial) ? initial : 'other'
}
