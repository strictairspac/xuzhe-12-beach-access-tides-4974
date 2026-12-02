export function clockLabel(minute: number) {
  const rounded = Math.round(minute)
  const fromMidnight = 480 + rounded
  const hours = Math.floor(fromMidnight / 60)
  const minutes = fromMidnight % 60
  return [hours, minutes].map(value => String(value).padStart(2, '0')).join(':')
}
