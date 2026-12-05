// =====================================================================
//  โจทย์ Final: test ของ PiggyFinal (แม่ลูก + struct + enum)
//  รัน: npx hardhat test test/practice/p5-PiggyFinal.ts
//
//  ส่วนบน = test ที่ผมเขียนไว้ใช้ตรวจ contract ของเติ้ล (ห้ามแก้)
//  ส่วนล่าง = YOUR TEST A, B ให้เติ้ลเขียนเอง
// =====================================================================
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("hardhatMainnet");

describe("Final: PiggyFinal", function () {
  let bank: any;
  let owner: any;
  let alice: any;
  let bob: any;
  const GOAL = ethers.parseEther("5");
  const DURATION = 60;

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    bank = await ethers.deployContract("PiggyFinal", [GOAL, "Trip", DURATION]);
  });

  async function closeIt() {
    await networkHelpers.time.increase(DURATION);
    await bank.connect(owner).closeBank();
  }

  // ---------- test ตรวจ (ห้ามแก้) ----------
  it("getInfo returns label and goal (2 values)", async function () {
    const [label, goal] = await bank.getInfo();
    expect(label).to.equal("Trip");
    expect(goal).to.equal(GOAL);
  });

  it("starts in SAVING, becomes FULL at goal", async function () {
    expect(await bank.state()).to.equal(0n);
    await bank.connect(alice).deposit({ value: ethers.parseEther("3") });
    await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
    expect(await bank.state()).to.equal(1n);
    expect(await bank.goalReached()).to.equal(true);
  });

  it("owner cannot deposit, empty deposit rejected", async function () {
    await expect(bank.connect(owner).deposit({ value: 1 })).to.be.revertedWith("Owner cannot deposit");
    await expect(bank.connect(alice).deposit({ value: 0 })).to.be.revertedWith("Must send ETH");
  });

  it("only owner closes, not too early", async function () {
    await expect(bank.connect(alice).closeBank()).to.be.revertedWith("Only owner");
    await expect(bank.connect(owner).closeBank()).to.be.revertedWith("Too early");
  });

  it("deposit after close -> Bank is closed (checked with enum)", async function () {
    await closeIt();
    await expect(bank.connect(alice).deposit({ value: 1 })).to.be.revertedWith("Bank is closed");
  });

  it("deposit still works when FULL (FULL is not CLOSED)", async function () {
    await bank.connect(alice).deposit({ value: GOAL });
    await bank.connect(bob).deposit({ value: 1 });
    expect(await bank.getSaving(bob.address)).to.equal(1n);
  });

  it("withdraw before close -> Bank is still open (checked with enum)", async function () {
    await bank.connect(alice).deposit({ value: 1 });
    await expect(bank.connect(alice).withdraw()).to.be.revertedWith("Bank is still open");
  });

  it("goal reached: owner takes all", async function () {
    await bank.connect(alice).deposit({ value: GOAL });
    await closeIt();
    await expect(bank.connect(owner).withdraw()).to.changeEtherBalances(ethers, [owner, bank], [GOAL, -GOAL]);
  });

  it("goal not reached: saver takes own money back", async function () {
    const amt = ethers.parseEther("2");
    await bank.connect(alice).deposit({ value: amt });
    await closeIt();
    await expect(bank.connect(owner).withdraw()).to.be.revertedWith("Goal not reached");
    await expect(bank.connect(alice).withdraw()).to.changeEtherBalances(ethers, [alice, bank], [amt, -amt]);
  });

  // ---------- เติ้ลเขียนเอง ----------

  // A) ใบเสร็จ: alice ฝาก 1 ether -> เก็บ tx (กดเองด้วย await) -> รอใบเสร็จ -> เช็ค status = 1
  it("YOUR TEST A: deposit receipt has status 1", async function () {
    const tx = await bank.connect(alice).deposit({ value: ethers.parseEther("1") }); // กดเอง = await
    const receipt = await tx.wait();               // รอใบเสร็จ
    expect(receipt.status).to.equal(1);            // 1 = สำเร็จ
  });

  // B) enum: ปิดกระปุก (closeIt) -> เช็คว่า state = CLOSED (เป็นเลขอะไร? อย่าลืม n)
  it("YOUR TEST B: state is CLOSED after closing", async function () {
    await closeIt();
    expect(await bank.state()).to.equal(2n);       // enum CLOSED = 2, ใน test มี n
  });
});
