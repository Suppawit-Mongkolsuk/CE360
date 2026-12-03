// Problem 1 (write code): PiggyBank first half
// Run: npx hardhat test test/practice/p1-PiggyBank.ts
// Uses the in-memory simulated network, so no `npx hardhat node` is needed.
import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create("hardhatMainnet");

describe("Problem 1: PiggyBank (first half)", function () {
  let bank: any;
  let owner: any;
  let alice: any;
  let bob: any;
  const GOAL = ethers.parseEther("5");

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    bank = await ethers.deployContract("PiggyBank", [GOAL, "Trip"]);
  });

  describe("constructor", function () {
    it("sets owner, goal, label", async function () {
      expect(await bank.owner()).to.equal(owner.address);
      expect(await bank.goal()).to.equal(GOAL);
      expect(await bank.label()).to.equal("Trip");
    });

    it("starts open in SAVING state", async function () {
      expect(await bank.isOpen()).to.equal(true);
      expect(await bank.state()).to.equal(0n); // SAVING
    });
  });

  describe("deposit", function () {
    it("records the deposit and emits Deposited", async function () {
      const amount = ethers.parseEther("1");
      await expect(bank.connect(alice).deposit({ value: amount }))
        .to.emit(bank, "Deposited")
        .withArgs(alice.address, amount, (t: bigint) => t > 0n);
      expect(await bank.savings(alice.address)).to.equal(amount);
    });

    it("moves ETH from the saver into the contract", async function () {
      const amount = ethers.parseEther("1.5");
      await expect(bank.connect(alice).deposit({ value: amount }))
        .to.changeEtherBalances(ethers, [alice, bank], [-amount, amount]);
    });

    it("adds up several deposits from the same saver", async function () {
      await bank.connect(alice).deposit({ value: ethers.parseEther("1") });
      await bank.connect(alice).deposit({ value: ethers.parseEther("0.5") });
      await bank.connect(bob).deposit({ value: ethers.parseEther("2") });
      expect(await bank.getSaving(alice.address)).to.equal(ethers.parseEther("1.5"));
      expect(await bank.getSaving(bob.address)).to.equal(ethers.parseEther("2"));
    });

    it("rejects a deposit of 0", async function () {
      await expect(bank.connect(alice).deposit({ value: 0 }))
        .to.be.revertedWith("Must send ETH");
    });

    it("rejects a deposit from the owner", async function () {
      await expect(bank.connect(owner).deposit({ value: ethers.parseEther("1") }))
        .to.be.revertedWith("Owner cannot deposit");
    });
  });

  describe("closeBank", function () {
    it("only the owner can close", async function () {
      await expect(bank.connect(alice).closeBank())
        .to.be.revertedWith("Only owner");
    });

    it("owner closes: isOpen false, state CLOSED, emits Closed", async function () {
      await expect(bank.connect(owner).closeBank())
        .to.emit(bank, "Closed")
        .withArgs((t: bigint) => t > 0n);
      expect(await bank.isOpen()).to.equal(false);
      expect(await bank.state()).to.equal(2n); // CLOSED
    });

    it("cannot close twice", async function () {
      await bank.connect(owner).closeBank();
      await expect(bank.connect(owner).closeBank())
        .to.be.revertedWith("Bank is closed");
    });

    it("no deposits after closing", async function () {
      await bank.connect(owner).closeBank();
      await expect(bank.connect(alice).deposit({ value: ethers.parseEther("1") }))
        .to.be.revertedWith("Bank is closed");
    });
  });
});
