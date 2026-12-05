// Problem 3 (find bugs): PiggyBank3 has the same rules as PiggyBank2
// Run: npx hardhat test test/practice/p3-PiggyBank3.ts
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("hardhatMainnet");

describe("Problem 3: PiggyBank3 (bug hunt)", function () {
  let bank: any;
  let owner: any;
  let alice: any;
  let bob: any;
  let carol: any;
  const GOAL = ethers.parseEther("5");
  const DURATION = 60; // seconds

  beforeEach(async function () {
    [owner, alice, bob, carol] = await ethers.getSigners();
    bank = await ethers.deployContract("PiggyBank3", [GOAL, "Trip", DURATION]);
  });

  describe("constructor", function () {
    it("sets owner, goal, label, open, SAVING", async function () {
      expect(await bank.owner()).to.equal(owner.address);
      expect(await bank.goal()).to.equal(GOAL);
      expect(await bank.label()).to.equal("Trip");
      expect(await bank.isOpen()).to.equal(true);
      expect(await bank.state()).to.equal(0n); // SAVING
    });

    it("sets unlockTime = deploy time + duration", async function () {
      const now = await networkHelpers.time.latest();
      expect(await bank.unlockTime()).to.equal(BigInt(now + DURATION));
    });
  });

  describe("deposit", function () {
    it("adds to savings and totalSaved, stays SAVING below goal", async function () {
      await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
      await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
      expect(await bank.savings(alice.address)).to.equal(ethers.parseEther("1"));
      expect(await bank.totalSaved()).to.equal(ethers.parseEther("3"));
      expect(await bank.state()).to.equal(0n); // SAVING
      expect(await bank.goalReached()).to.equal(false);
    });

    it("adds up two deposits from the same saver", async function () {
      await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
      await bank.connect(alice).deposit({ value: ethers.parseEther("0.5") });
      expect(await bank.getSaving(alice.address)).to.equal(ethers.parseEther("1.5"));
    });

    it("switches to FULL when totalSaved reaches goal", async function () {
      await bank.connect(alice).deposit({ value: ethers.parseEther("3") });
      await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
      expect(await bank.state()).to.equal(1n); // FULL
      expect(await bank.goalReached()).to.equal(true);
    });

    it("deposit after closing is rejected", async function () {
      await networkHelpers.time.increase(DURATION);
      await bank.connect(owner).closeBank();
      await expect(bank.connect(alice).deposit({ value: 1n }))
        .to.be.revertedWith("Bank is closed");
    });

    it("still rejects 0 and the owner", async function () {
      await expect(bank.connect(alice).deposit({ value: 0 }))
        .to.be.revertedWith("Must send ETH");
      await expect(bank.connect(owner).deposit({ value: 1n }))
        .to.be.revertedWith("Owner cannot deposit");
    });
  });

  describe("closeBank", function () {
    it("rejects closing before unlockTime", async function () {
      await expect(bank.connect(owner).closeBank())
        .to.be.revertedWith("Too early");
    });

    it("owner can close after unlockTime", async function () {
      await networkHelpers.time.increase(DURATION);
      await expect(bank.connect(owner).closeBank()).to.emit(bank, "Closed");
      expect(await bank.isOpen()).to.equal(false);
      expect(await bank.state()).to.equal(2n); // CLOSED
    });

    it("owner can close exactly at unlockTime", async function () {
      const t = await bank.unlockTime();
      await networkHelpers.time.setNextBlockTimestamp(t);
      await expect(bank.connect(owner).closeBank()).to.emit(bank, "Closed");
    });

    it("owner cannot close 1 second before unlockTime", async function () {
      const t = await bank.unlockTime();
      await networkHelpers.time.setNextBlockTimestamp(t - 1n);
      await expect(bank.connect(owner).closeBank())
        .to.be.revertedWith("Too early");
    });

    it("non-owner cannot close", async function () {
      await networkHelpers.time.increase(DURATION);
      await expect(bank.connect(alice).closeBank())
        .to.be.revertedWith("Only owner");
    });
  });

  describe("withdraw", function () {
    it("nobody can withdraw while the bank is open", async function () {
      await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
      await expect(bank.connect(alice).withdraw())
        .to.be.revertedWith("Bank is still open");
    });

    describe("goal reached", function () {
      beforeEach(async function () {
        await bank.connect(alice).deposit({ value: ethers.parseEther("3") });
        await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
        await networkHelpers.time.increase(DURATION);
        await bank.connect(owner).closeBank();
      });

      it("owner takes everything and Withdrawn is emitted", async function () {
        const total = ethers.parseEther("5");
        const tx = bank.connect(owner).withdraw();
        await expect(tx).to.changeEtherBalances(ethers, [owner, bank], [total, -total]);
        await expect(tx).to.emit(bank, "Withdrawn")
          .withArgs(owner.address, total, (t: bigint) => t > 0n);
      });

      it("owner cannot withdraw twice", async function () {
        await bank.connect(owner).withdraw();
        await expect(bank.connect(owner).withdraw())
          .to.be.revertedWith("Nothing to withdraw");
      });

      it("savers cannot get a refund", async function () {
        await expect(bank.connect(alice).withdraw())
          .to.be.revertedWith("Goal reached");
      });
    });

    describe("goal not reached", function () {
      beforeEach(async function () {
        await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
        await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
        await networkHelpers.time.increase(DURATION);
        await bank.connect(owner).closeBank();
      });

      it("savers get their own money back", async function () {
        const amt = ethers.parseEther("1");
        const tx = bank.connect(alice).withdraw();
        await expect(tx).to.changeEtherBalances(ethers, [alice, bank], [amt, -amt]);
        await expect(tx).to.emit(bank, "Withdrawn")
          .withArgs(alice.address, amt, (t: bigint) => t > 0n);
        expect(await bank.savings(alice.address)).to.equal(0n);
      });

      it("saver cannot withdraw twice", async function () {
        await bank.connect(alice).withdraw();
        await expect(bank.connect(alice).withdraw())
          .to.be.revertedWith("Nothing to withdraw");
      });

      it("someone who never saved gets nothing", async function () {
        await expect(bank.connect(carol).withdraw())
          .to.be.revertedWith("Nothing to withdraw");
      });

      it("owner cannot take the money", async function () {
        await expect(bank.connect(owner).withdraw())
          .to.be.revertedWith("Goal not reached");
      });
    });
  });
});
