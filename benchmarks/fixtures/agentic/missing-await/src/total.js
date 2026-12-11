const { getPrice } = require('./prices');

// Sums the prices of the given item ids.
async function total(ids) {
  let sum = 0;
  for (const id of ids) {
    const price = getPrice(id);
    sum += price;
  }
  return sum;
}

module.exports = { total };
