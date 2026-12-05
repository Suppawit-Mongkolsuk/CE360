// =====================================================================
//  ซ้อมระบบ 1: test ของ Vote — เขียนเองทั้งไฟล์ ตั้งแต่ import
//  รัน: npx hardhat test test/practice/p6-Vote.ts
//
//  setup:
//    fee = 0.1 ether, ระยะเวลา = 60 วินาที
//    beforeEach: deploy แล้วให้ owner เพิ่มผู้สมัคร "Cat" (id 0) กับ "Dog" (id 1)
//
//  ต้องมี 5 it:
//    1) getCandidate(0) ได้ชื่อ "Cat" คะแนน 0
//    2) alice โหวตแล้ว โหวตซ้ำ -> "Already voted"
//    3) bob โหวต Dog -> ประกาศ Voted (bob, 1, เวลา > 0)
//    4) alice โหวต Dog -> ใบเสร็จ status = 1 และ winnerId = 1
//    5) alice โหวต Cat, bob โหวต Dog -> ปิดโหวต -> state = CLOSED
//       -> owner ถอน: owner ได้ +0.2 ether, ตู้เสีย 0.2 ether
//
//  ใช้ A4 ได้ ห้ามเปิดไฟล์ p4/p5
// =====================================================================

import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("hardhatMainnet");

describe("Vote", function () {
  let vote: any;
  let owner: any;
  let alice: any;
  let bob: any;
  const FEE = ethers.parseEther("0.1");
  const DURATION = 60;

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    vote = await ethers.deployContract("Vote", [FEE, DURATION]);
    await vote.connect(owner).addCandidate("Cat");
    await vote.connect(owner).addCandidate("Dog");
  });

  async function closeIt() {
    await networkHelpers.time.increase(DURATION);
    await vote.connect(owner).closeVote();
  }

  it("1 getCandidate", async function () {
    const [name, count] = await vote.getCandidate(0);
    expect(name).to.equal("Cat");
    expect(count).to.equal(0n);
  });

  it("2 Already voted", async function () {
    await vote.connect(alice).vote(1, { value: FEE });
    await expect(vote.connect(alice).vote(0, { value: FEE })).to.be.revertedWith("Already voted");
  });

  it("3 emit Voted", async function () {
    await expect(vote.connect(bob).vote(1, { value: FEE }))
      .to.emit(vote, "Voted").withArgs(bob, 1n, (t: bigint) => t > 0n);
  });

  it("4 receipt + winnerId", async function () {
    const tx = await vote.connect(alice).vote(1, { value: FEE });
    const receipt = await tx.wait();
    expect(receipt.status).to.equal(1);
    expect(await vote.winnerId()).to.equal(1n);
  });

  it("5 close + withdraw", async function () {
    await vote.connect(alice).vote(0, { value: FEE });
    await vote.connect(bob).vote(1, { value: FEE });
    await closeIt();
    expect(await vote.state()).to.equal(1n);
    await expect(vote.connect(owner).withdraw())
      .to.changeEtherBalances(ethers, [owner, vote], [FEE * 2n, -(FEE * 2n)]);
  });
});
