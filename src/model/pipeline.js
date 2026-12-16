/**
 * ChipScope Classic 5-Stage Pipeline Simulator (IF, ID, EX, MEM, WB)
 *
 * Pure educational model. No UI code.
 *
 * Fixed educational assumptions:
 * 1. One instruction fetched per cycle, in order.
 * 2. Registers are written in the first half of WB and read in the second half of ID,
 *    so a consumer's ID may happen in the SAME cycle as the producer's WB.
 * 3. Only RAW (read-after-write) data hazards are modelled.
 *    SW is treated as reading both registers in ID/EX (simplification).
 * 4. Forwarding OFF: a consumer cannot leave ID until its ID cycle >= producer's WB cycle.
 * 5. Forwarding ON: ALU results forward from end of EX to start of next EX (0 stalls).
 *    Load (LW) results are ready at end of MEM, so a dependent instruction immediately after
 *    LW needs 1 stall cycle.
 * 6. Branches (BEQ) resolve in EX:
 *    - "alwaysStall": next instruction is not fetched until BEQ finishes EX (2 bubble cycles).
 *    - "predictNotTaken": 0 penalty if outcome is N; if T, the 2 wrongly fetched
 *      instructions are flushed, costing 2 cycles before fetching the target sequence.
 * 7. Total cycles with no stalls = instructions + 4.
 */

import coefficients from '../../data/coefficients.json';

/**
 * Parse a single assembly line into a structured instruction object.
 *
 * Supported:
 * - ADD rd,rs,rt
 * - SUB rd,rs,rt
 * - LW rt,offset(rs)
 * - SW rt,offset(rs)
 * - BEQ rs,rt,label T|N
 *
 * @param {string} line
 * @returns {object}
 */
export function parseInstruction(line) {
  const cleaned = line.replace(/(#|\/\/).*$/, '').trim();
  if (!cleaned) return null;

  const aluMatch = cleaned.match(
    /^(ADD|SUB)\s+([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)$/i
  );
  if (aluMatch) {
    const op = aluMatch[1].toUpperCase();
    return {
      raw: cleaned,
      op,
      destReg: aluMatch[2].toUpperCase(),
      srcRegs: [aluMatch[3].toUpperCase(), aluMatch[4].toUpperCase()],
      outcome: null,
    };
  }

  const memMatch = cleaned.match(
    /^(LW|SW)\s+([A-Za-z0-9_]+)\s*,\s*-?\d+\s*\(\s*([A-Za-z0-9_]+)\s*\)$/i
  );
  if (memMatch) {
    const op = memMatch[1].toUpperCase();
    const rt = memMatch[2].toUpperCase();
    const rs = memMatch[3].toUpperCase();
    if (op === 'LW') {
      return {
        raw: cleaned,
        op,
        destReg: rt,
        srcRegs: [rs],
        outcome: null,
      };
    }
    // Simplification: SW is treated as reading both rt and rs in ID/EX
    return {
      raw: cleaned,
      op,
      destReg: null,
      srcRegs: [rt, rs],
      outcome: null,
    };
  }

  const beqMatch = cleaned.match(
    /^BEQ\s+([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)\s*,\s*([A-Za-z0-9_]+)(?:\s+([TN]))?$/i
  );
  if (beqMatch) {
    const outcome = (beqMatch[4] ?? 'N').toUpperCase();
    return {
      raw: cleaned,
      op: 'BEQ',
      destReg: null,
      srcRegs: [beqMatch[1].toUpperCase(), beqMatch[2].toUpperCase()],
      label: beqMatch[3],
      outcome,
    };
  }

  throw new Error(
    `Invalid instruction "${cleaned}". Supported: ADD rd,rs,rt | SUB rd,rs,rt | LW rt,offset(rs) | SW rt,offset(rs) | BEQ rs,rt,label T|N`
  );
}

/**
 * Parse a multi-line assembly program.
 *
 * @param {string | string[]} program
 * @returns {object[]}
 */
export function parseProgram(program) {
  const lines = Array.isArray(program)
    ? program
    : String(program).split(/\r?\n/);
  const instructions = [];
  for (const line of lines) {
    const parsed = parseInstruction(line);
    if (parsed) instructions.push(parsed);
  }
  return instructions;
}

/**
 * Simulate a classic 5-stage pipeline on a sequence of instructions.
 *
 * @param {string | string[]} program
 * @param {object} [options]
 * @param {boolean} [options.forwarding]
 * @param {"alwaysStall" | "predictNotTaken"} [options.branchMode]
 * @returns {object}
 */
export function simulatePipeline(program, options = {}) {
  const defaults = coefficients.pipeline.defaults;
  const forwarding = options.forwarding ?? defaults.forwarding;
  const branchMode = options.branchMode ?? defaults.branchMode;

  if (branchMode !== 'alwaysStall' && branchMode !== 'predictNotTaken') {
    throw new Error('branchMode must be "alwaysStall" or "predictNotTaken".');
  }

  const instructions = parseProgram(program);
  if (instructions.length === 0) {
    return {
      instructions: [],
      rows: [],
      totalCycles: 0,
      stallCycles: 0,
      cpi: 0,
      forwarding,
      branchMode,
    };
  }

  const scheduled = [];
  let prevIfCycle = 0;
  let prevExCycle = 0;
  let branchFetchHoldUntil = 0;
  let prevBranchFlushBubbles = null;

  for (let i = 0; i < instructions.length; i += 1) {
    const instr = instructions[i];

    // Fetch in order; wait if an earlier branch serialized or flushed fetch.
    const ifCycle = Math.max(prevIfCycle + 1, branchFetchHoldUntil);

    // Cannot enter ID until previous instruction has left ID (entered EX).
    const idStartCycle = Math.max(ifCycle + 1, prevExCycle);

    // Check RAW dependencies against all prior instructions that write a needed register.
    let requiredIdEnd = idStartCycle;
    for (let j = 0; j < i; j += 1) {
      const producer = scheduled[j];
      if (!producer.destReg) continue;
      if (!instr.srcRegs.includes(producer.destReg)) continue;

      if (!forwarding) {
        // Forwarding OFF: consumer ID may occur in the SAME cycle as producer WB
        // (write in 1st half of WB, read in 2nd half of ID).
        requiredIdEnd = Math.max(requiredIdEnd, producer.wbCycle);
      } else if (producer.op === 'LW') {
        // Forwarding ON + Load-use: LW result ready at end of MEM, so EX >= memCycle + 1 => ID end >= memCycle.
        requiredIdEnd = Math.max(requiredIdEnd, producer.memCycle);
      } else {
        // Forwarding ON + ALU: result ready at end of EX => EX >= exCycle + 1 => ID end >= exCycle.
        requiredIdEnd = Math.max(requiredIdEnd, producer.exCycle);
      }
    }

    const idEndCycle = requiredIdEnd;
    const exCycle = idEndCycle + 1;
    const memCycle = exCycle + 1;
    const wbCycle = memCycle + 1;

    const bubblesFromPriorBranch = prevBranchFlushBubbles;
    prevBranchFlushBubbles = null;

    scheduled.push({
      ...instr,
      index: i,
      ifCycle,
      idStartCycle,
      idEndCycle,
      exCycle,
      memCycle,
      wbCycle,
      bubblesFromPriorBranch,
    });

    prevIfCycle = ifCycle;
    prevExCycle = exCycle;

    if (instr.op === 'BEQ') {
      const hasPenalty =
        branchMode === 'alwaysStall' ||
        (branchMode === 'predictNotTaken' && instr.outcome === 'T');
      if (hasPenalty) {
        branchFetchHoldUntil = exCycle + 1;
        prevBranchFlushBubbles = {
          startCycle: ifCycle + 1,
          endCycle: exCycle,
          kind: branchMode === 'predictNotTaken' ? 'flush' : 'bubble',
        };
      } else {
        branchFetchHoldUntil = 0;
      }
    } else {
      branchFetchHoldUntil = 0;
    }
  }

  const totalCycles = scheduled[scheduled.length - 1].wbCycle;
  const idealCycles = instructions.length + 4;
  const stallCycles = Math.max(0, totalCycles - idealCycles);
  const cpi = totalCycles / instructions.length;

  const rows = scheduled.map((item) => {
    const cells = Array.from({ length: totalCycles }, () => null);

    if (item.bubblesFromPriorBranch) {
      for (
        let c = item.bubblesFromPriorBranch.startCycle;
        c <= item.bubblesFromPriorBranch.endCycle;
        c += 1
      ) {
        cells[c - 1] = 'stall';
      }
    }

    cells[item.ifCycle - 1] = 'IF';
    for (let c = item.ifCycle + 1; c < item.idStartCycle; c += 1) {
      cells[c - 1] = 'stall';
    }
    for (let c = item.idStartCycle; c < item.idEndCycle; c += 1) {
      cells[c - 1] = 'stall';
    }
    cells[item.idEndCycle - 1] = 'ID';
    cells[item.exCycle - 1] = 'EX';
    cells[item.memCycle - 1] = 'MEM';
    cells[item.wbCycle - 1] = 'WB';

    return {
      raw: item.raw,
      op: item.op,
      cells,
      ifCycle: item.ifCycle,
      idEndCycle: item.idEndCycle,
      exCycle: item.exCycle,
      memCycle: item.memCycle,
      wbCycle: item.wbCycle,
    };
  });

  return {
    instructions: scheduled,
    rows,
    totalCycles,
    stallCycles,
    cpi,
    forwarding,
    branchMode,
  };
}
