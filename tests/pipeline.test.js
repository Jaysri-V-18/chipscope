import { describe, it, expect } from 'vitest';
import { simulatePipeline } from '../src/model/pipeline.js';

describe('pipeline.js classic 5-stage pipeline simulator', () => {
  it('1. runs two independent ADDs in 6 cycles with 0 stalls in both forwarding modes', () => {
    /*
     * Cycle-by-cycle trace (independent instructions, forwarding OFF and ON):
     *   C1: I1=IF
     *   C2: I1=ID,  I2=IF
     *   C3: I1=EX,  I2=ID
     *   C4: I1=MEM, I2=EX
     *   C5: I1=WB,  I2=MEM
     *   C6:         I2=WB
     * Total = 2 instructions + 4 = 6 cycles, 0 stall cycles.
     */
    const program = 'ADD R1,R2,R3\nADD R4,R5,R6';

    for (const forwarding of [false, true]) {
      const res = simulatePipeline(program, { forwarding });
      expect(res.totalCycles).toBe(6);
      expect(res.stallCycles).toBe(0);
    }
  });

  it('2. handles back-to-back RAW hazard (forwarding OFF = 8 cycles/2 stalls, ON = 6 cycles/0 stalls)', () => {
    /*
     * Program: I1: ADD R1,R2,R3 | I2: SUB R4,R1,R5
     *
     * Forwarding OFF (consumer ID must wait until >= producer WB cycle):
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   I2: C2=IF, C3=stall, C4=stall, C5=ID (reads R1 in 2nd half after I1 WB), C6=EX, C7=MEM, C8=WB
     *   Total = 8 cycles, 2 stalls.
     *
     * Forwarding ON (ALU result forwarded from end of I1's EX (C3) to start of I2's EX (C4)):
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   I2: C2=IF, C3=ID, C4=EX, C5=MEM, C6=WB
     *   Total = 6 cycles, 0 stalls.
     */
    const program = 'ADD R1,R2,R3\nSUB R4,R1,R5';

    const off = simulatePipeline(program, { forwarding: false });
    expect(off.totalCycles).toBe(8);
    expect(off.stallCycles).toBe(2);

    const on = simulatePipeline(program, { forwarding: true });
    expect(on.totalCycles).toBe(6);
    expect(on.stallCycles).toBe(0);
  });

  it('3. handles RAW consumer two instructions later (OFF = 8 cycles/1 stall, ON = 7 cycles/0 stalls)', () => {
    /*
     * Program: I1: ADD R1,R2,R3 | I2: ADD R7,R8,R9 | I3: SUB R4,R1,R5
     *
     * Forwarding OFF:
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   I2: C2=IF, C3=ID, C4=EX, C5=MEM, C6=WB
     *   I3: C3=IF, C4=stall (4 < I1.WB=5), C5=ID (5 >= 5), C6=EX, C7=MEM, C8=WB
     *   Total = 8 cycles, 1 stall.
     *
     * Forwarding ON:
     *   I1: C1=IF..C5=WB
     *   I2: C2=IF..C6=WB
     *   I3: C3=IF, C4=ID, C5=EX (forwarded from I1 EX/MEM), C6=MEM, C7=WB
     *   Total = 7 cycles, 0 stalls.
     */
    const program = 'ADD R1,R2,R3\nADD R7,R8,R9\nSUB R4,R1,R5';

    const off = simulatePipeline(program, { forwarding: false });
    expect(off.totalCycles).toBe(8);
    expect(off.stallCycles).toBe(1);

    const on = simulatePipeline(program, { forwarding: true });
    expect(on.totalCycles).toBe(7);
    expect(on.stallCycles).toBe(0);
  });

  it('4. handles load-use hazard (OFF = 8 cycles/2 stalls, ON = 7 cycles/1 stall)', () => {
    /*
     * Program: I1: LW R1,0(R2) | I2: ADD R3,R1,R4
     *
     * Forwarding OFF:
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   I2: C2=IF, C3=stall, C4=stall, C5=ID (5 >= I1.WB=5), C6=EX, C7=MEM, C8=WB
     *   Total = 8 cycles, 2 stalls.
     *
     * Forwarding ON (LW result available at end of MEM = C4, so I2 EX starts at C5):
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   I2: C2=IF, C3=stall, C4=ID, C5=EX, C6=MEM, C7=WB
     *   Total = 7 cycles, 1 stall.
     */
    const program = 'LW R1,0(R2)\nADD R3,R1,R4';

    const off = simulatePipeline(program, { forwarding: false });
    expect(off.totalCycles).toBe(8);
    expect(off.stallCycles).toBe(2);

    const on = simulatePipeline(program, { forwarding: true });
    expect(on.totalCycles).toBe(7);
    expect(on.stallCycles).toBe(1);
  });

  it('5. handles BEQ followed by 2 independent ADDs under alwaysStall and predictNotTaken', () => {
    /*
     * Program: I1: BEQ R1,R2,L1 T (or N) | I2: ADD R3,R4,R5 | I3: ADD R6,R7,R8
     *
     * "alwaysStall" mode (with outcome T):
     *   I1: C1=IF, C2=ID, C3=EX (branch resolves end of C3), C4=MEM, C5=WB
     *   C2, C3: 2 bubble cycles (next instruction not fetched until branch finishes EX)
     *   I2: C4=IF, C5=ID, C6=EX, C7=MEM, C8=WB
     *   I3: C5=IF, C6=ID, C7=EX, C8=MEM, C9=WB
     *   Total = 3 + 4 + 2 = 9 cycles, 2 stalls.
     *
     * "predictNotTaken" with outcome N (correctly predicted, 0 penalty):
     *   I1: C1=IF..C5=WB
     *   I2: C2=IF..C6=WB
     *   I3: C3=IF..C7=WB
     *   Total = 7 cycles, 0 stalls.
     *
     * "predictNotTaken" with outcome T (2 wrongly fetched instructions flushed at end of C3):
     *   I1: C1=IF, C2=ID, C3=EX, C4=MEM, C5=WB
     *   C2, C3: 2 flushed wrong-path fetches
     *   I2: C4=IF..C8=WB
     *   I3: C5=IF..C9=WB
     *   Total = 9 cycles, 2 stalls.
     */
    const takenProgram = 'BEQ R1,R2,L1 T\nADD R3,R4,R5\nADD R6,R7,R8';
    const notTakenProgram = 'BEQ R1,R2,L1 N\nADD R3,R4,R5\nADD R6,R7,R8';

    const alwaysStall = simulatePipeline(takenProgram, {
      forwarding: true,
      branchMode: 'alwaysStall',
    });
    expect(alwaysStall.totalCycles).toBe(9);
    expect(alwaysStall.stallCycles).toBe(2);

    const predictN = simulatePipeline(notTakenProgram, {
      forwarding: true,
      branchMode: 'predictNotTaken',
    });
    expect(predictN.totalCycles).toBe(7);
    expect(predictN.stallCycles).toBe(0);

    const predictT = simulatePipeline(takenProgram, {
      forwarding: true,
      branchMode: 'predictNotTaken',
    });
    expect(predictT.totalCycles).toBe(9);
    expect(predictT.stallCycles).toBe(2);
  });
});
