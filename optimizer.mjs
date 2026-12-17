export function parsePoints(input) {
  const text = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
  return BigInt(text.replaceAll(",", ""));
}

function isBetter(candidate, current) {
  if (candidate.value !== current.value) return candidate.value > current.value;
  if (candidate.spent !== current.spent) return candidate.spent < current.spent;
  return candidate.count < current.count;
}

export function optimize(points, offers) {
  const options = offers.filter(({ cost }) => cost <= points);
  if (!options.length) return { value: 0n, spent: 0n, left: points, vouchers: [] };

  options.sort((first, second) => {
    if (first.value === second.value) return 0;
    return first.value > second.value ? -1 : 1;
  });

  if (options.length === 1) {
    const option = options[0];
    const cost = BigInt(option.cost);
    const quantity = points / cost;
    const spent = quantity * cost;
    return { value: quantity * option.value, spent, left: points - spent, vouchers: [{ ...option, quantity }] };
  }

  const largestCost = Math.max(...options.map(({ cost }) => cost));
  const bestRate = options.reduce((best, option) =>
    option.value * BigInt(best.cost) > best.value * BigInt(option.cost) ? option : best,
  );

  const solutions = [{ value: 0n, spent: 0, count: 0, choice: null }];
  let repeatedSteps = 0;
  let extraVouchers = 0n;
  let budget = 0;

  while (budget < points) {
    budget += 1;
    let best = solutions[budget - 1];
    for (const option of options) {
      if (option.cost > budget) continue;
      const previous = solutions[budget - option.cost];
      const candidate = {
        value: previous.value + option.value,
        spent: previous.spent + option.cost,
        count: previous.count + 1,
        choice: { option, next: previous.choice },
      };
      if (isBetter(candidate, best)) best = candidate;
    }
    solutions.push(best);

    const prior = solutions[budget - bestRate.cost];
    const repeats = prior && best.value === prior.value + bestRate.value &&
      best.spent === prior.spent + bestRate.cost && best.count === prior.count + 1;
    repeatedSteps = repeats ? repeatedSteps + 1 : 0;

    // Every transition looks back at most largestCost budgets. Once that entire
    // window repeats with one more best-rate voucher, the recurrence repeats too.
    if (repeatedSteps === largestCost) {
      const period = BigInt(bestRate.cost);
      const remaining = points - BigInt(budget);
      extraVouchers = (remaining + period - 1n) / period;
      budget = Number(points - extraVouchers * period);
      break;
    }
  }

  const selection = solutions[budget];
  const quantities = new Map([[bestRate, extraVouchers]]);
  for (let choice = selection.choice; choice; choice = choice.next) {
    quantities.set(choice.option, (quantities.get(choice.option) ?? 0n) + 1n);
  }

  const spent = BigInt(selection.spent) + extraVouchers * BigInt(bestRate.cost);
  return {
    value: selection.value + extraVouchers * bestRate.value,
    spent,
    left: points - spent,
    vouchers: options.filter((option) => quantities.get(option)).map((option) => ({
      ...option,
      quantity: quantities.get(option),
    })),
  };
}
