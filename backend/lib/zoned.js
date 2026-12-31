/** Converts a wall-clock time such as 2027-03-28 19:30 in Paris to the matching instant. */
const zonedTime = (year, month, day, hour, minute, timeZone) => {
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  });
  const shownAt = (instant) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  };

  // The second pass settles times close to a daylight-saving change.
  let instant = wanted;
  for (let pass = 0; pass < 2; pass += 1) instant += wanted - shownAt(instant);
  return new Date(instant);
};

module.exports = { zonedTime };
