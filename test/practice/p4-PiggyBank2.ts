// =====================================================================
//  โจทย์ข้อ 4 (เขียน test): ฉากใหม่ของ PiggyBank2 ของเติ้ล
//  รัน: npx hardhat test test/practice/p4-PiggyBank2.ts
//
//  - test 1-2: เติม ____ ให้ครบ
//  - test 3: เขียนเพิ่ม 2 บรรทัด
//  - test 4: เขียนเองทั้งก้อน
//  ทุก test ต้องผ่านเมื่อรันกับ contracts/practice/PiggyBank2.sol
//
//  ทวน PiggyBank2:
//    deposit()          -> owner ฝากไม่ได้, ปิดแล้วฝากไม่ได้ ("Bank is closed"),
//                          ประกาศ event Deposited(คนฝาก, ยอด, เวลา)
//    getSaving(address) -> ดูยอดของคนนั้น
//    withdraw()         -> ถ้ายังไม่ถึงเป้า คนฝากถอนยอดของตัวเองคืนได้
// =====================================================================
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("hardhatMainnet");

describe("Problem 4: PiggyBank2 new scenarios", function () {
  let bank: any;
  let owner: any;
  let alice: any;
  let bob: any;
  const GOAL = ethers.parseEther("5"); // เป้า 5 ether
  const DURATION = 60;                 // ล็อก 60 วินาที

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    bank = await ethers.deployContract("PiggyBank2", [GOAL, "Trip", DURATION]);
  });

  // ตัวช่วย (เขียนไว้ให้แล้ว): เลื่อนเวลาให้เลย unlockTime แล้วให้ owner ปิดกระปุก
  // ใช้แค่: await closeIt();
  async function closeIt() {
    await networkHelpers.time.increase(DURATION);
    await bank.connect(owner).closeBank();
  }

  // 1) revertedWith — เติม ____
  //    ฉาก: ปิดกระปุกแล้ว มีคนมาฝากเพิ่ม ต้องโดนปฏิเสธ
  //    ระวัง: เลือกคนที่ "มีสิทธิ์ฝาก" ปกติ ไม่งั้นจะโดน require ข้ออื่นตีกลับก่อน ข้อความจะไม่ตรง
  it("rejects a deposit after the bank is closed", async function () {
    await closeIt();
    await expect(bank.connect(bob).deposit({ value: ethers.parseEther("1") }))
      .to.be.revertedWith("Bank is closed");
  });

  // 2) emit + withArgs — เติม ____
  //    ฉาก: alice ฝาก 1.5 ether ตู้ต้องประกาศ Deposited ว่า "alice ฝาก 1.5"
  it("emits Deposited with saver and amount", async function () {
    const amt = ethers.parseEther("1.5");
    const tx = bank.connect(alice).deposit({ value: amt });
    await expect(tx).to.emit(bank, "Deposited")
      .withArgs(alice, amt, (t: bigint) => t > 0n);
  });

  // 3) equal — เขียนเพิ่ม 2 บรรทัด
  //    ฉาก: alice ฝาก 2 ครั้ง ยอดต้องบวกรวมกัน
  it("getSaving adds up two deposits from alice", async function () {
    await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
    // (ก) alice ฝากเพิ่มอีก 0.5 ether
    await bank.connect(alice).deposit({ value: ethers.parseEther("0.5") });
    // (ข) เช็คว่ายอดของ alice ตอนนี้ = 1.5 ether
    expect(await bank.getSaving(alice)).to.equal(ethers.parseEther("1.5"));

  });

  // 4) changeEtherBalances — เขียนเองทั้งก้อน
  //    ฉาก: alice ฝาก 1 ether, bob ฝาก 2 ether (รวม 3 ยังไม่ถึงเป้า 5)
  //         เวลาผ่านไป owner ปิดกระปุก (ใช้ closeIt())
  //         bob ถอนเงิน
  //    เช็คใน assertion เดียว: bob ได้ +2 ether, ตู้เสีย 2 ether, alice เปลี่ยน 0
  it("bob withdraws his own savings and alice is untouched", async function () { 
    await bank.connect(alice).deposit({value : ethers.parseEther("1")});
    await bank.connect(bob).deposit({value : ethers.parseEther("2")});

    expect(await bank.goalReached()).to.equal(false);
    await closeIt();
    await expect(bank.connect(bob).withdraw()).to.changeEtherBalances(ethers , [bob , bank , alice] , [ethers.parseEther("2") , ethers.parseEther("-2") , ethers.parseEther("0")]); // ถ้าเช็คหลายคนต้องมี s ต่อท้าย
  });
});
