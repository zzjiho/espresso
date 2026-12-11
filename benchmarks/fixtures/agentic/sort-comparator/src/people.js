// Returns a new array of people sorted by age, youngest first.
function byAge(people) {
  return [...people].sort((a, b) => a.age > b.age);
}

module.exports = { byAge };
