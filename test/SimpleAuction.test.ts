import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

describe("SimpleAuction QA suite", function () {
  const biddingTime = 60 * 60;
  const oneEth = ethers.parseEther("1");
  const twoEth = ethers.parseEther("2");

  async function deployAuctionFixture() {
    const [deployer, beneficiary, bidderA, bidderB, outsider] =
      await ethers.getSigners();
    const SimpleAuction = await ethers.getContractFactory("SimpleAuction");
    const auction = await SimpleAuction.deploy(
      biddingTime,
      beneficiary.address,
    );

    return { auction, deployer, beneficiary, bidderA, bidderB, outsider };
  }

  async function deployAuctionWithRejectingBidderFixture() {
    const fixture = await deployAuctionFixture();
    const RevertingBidder = await ethers.getContractFactory("RevertingBidder");
    const rejectingBidder = await RevertingBidder.deploy();

    return { ...fixture, rejectingBidder };
  }

  describe("deployment", function () {
    it("records beneficiary and creates a future end time", async function () {
      const { auction, beneficiary } = await loadFixture(deployAuctionFixture);
      const now = await time.latest();

      expect(await auction.beneficiary()).to.equal(beneficiary.address);
      expect(await auction.auctionEndTime()).to.be.greaterThan(now);
      expect(await auction.ended()).to.equal(false);
    });
  });

  describe("bidding", function () {
    it("accepts the first valid bid and emits the bid event", async function () {
      const { auction, bidderA } = await loadFixture(deployAuctionFixture);

      await expect(auction.connect(bidderA).bid({ value: oneEth }))
        .to.emit(auction, "HighestBidIncreased")
        .withArgs(bidderA.address, oneEth);

      expect(await auction.highestBidder()).to.equal(bidderA.address);
      expect(await auction.highestBid()).to.equal(oneEth);
    });

    it("rejects a zero bid and reports the current highest bid", async function () {
      const { auction, bidderA } = await loadFixture(deployAuctionFixture);

      await expect(auction.connect(bidderA).bid({ value: 0 }))
        .to.be.revertedWithCustomError(auction, "BidNotHighEnough")
        .withArgs(0);
    });

    it("rejects equal and lower bids without changing auction state", async function () {
      const { auction, bidderA, bidderB } =
        await loadFixture(deployAuctionFixture);

      await auction.connect(bidderA).bid({ value: oneEth });

      await expect(auction.connect(bidderB).bid({ value: oneEth }))
        .to.be.revertedWithCustomError(auction, "BidNotHighEnough")
        .withArgs(oneEth);

      expect(await auction.highestBidder()).to.equal(bidderA.address);
      expect(await auction.highestBid()).to.equal(oneEth);
    });

    it("moves the previous highest bid to pending returns when overbid", async function () {
      const { auction, bidderA, bidderB } =
        await loadFixture(deployAuctionFixture);

      await auction.connect(bidderA).bid({ value: oneEth });

      await expect(auction.connect(bidderB).bid({ value: twoEth }))
        .to.emit(auction, "HighestBidIncreased")
        .withArgs(bidderB.address, twoEth);

      expect(await auction.pendingReturns(bidderA.address)).to.equal(oneEth);
      expect(await auction.highestBidder()).to.equal(bidderB.address);
      expect(await auction.highestBid()).to.equal(twoEth);
    });

    it("rejects bids after the auction deadline", async function () {
      const { auction, bidderA } = await loadFixture(deployAuctionFixture);

      await time.increaseTo(await auction.auctionEndTime() + 1n);

      await expect(
        auction.connect(bidderA).bid({ value: oneEth }),
      ).to.be.revertedWithCustomError(auction, "AuctionAlreadyEnded");
    });
  });

  describe("withdrawals", function () {
    it("lets an overbid bidder withdraw exactly their pending return", async function () {
      const { auction, bidderA, bidderB } =
        await loadFixture(deployAuctionFixture);

      await auction.connect(bidderA).bid({ value: oneEth });
      await auction.connect(bidderB).bid({ value: twoEth });

      await expect(() => auction.connect(bidderA).withdraw()).to.changeEtherBalances(
        [auction, bidderA],
        [-oneEth, oneEth],
      );

      expect(await auction.pendingReturns(bidderA.address)).to.equal(0);
    });

    it("treats a no-op withdrawal as successful and leaves balances unchanged", async function () {
      const { auction, outsider } = await loadFixture(deployAuctionFixture);

      await expect(() => auction.connect(outsider).withdraw()).to.changeEtherBalance(
        auction,
        0,
      );
      await expect(auction.connect(outsider).withdraw()).to.not.emit(
        auction,
        "Withdrawal",
      );
    });

    it("restores pending returns when a bidder rejects the refund transfer", async function () {
      const { auction, bidderB, rejectingBidder } = await loadFixture(
        deployAuctionWithRejectingBidderFixture,
      );

      await rejectingBidder.placeBid(await auction.getAddress(), {
        value: oneEth,
      });
      await auction.connect(bidderB).bid({ value: twoEth });

      await expect(
        rejectingBidder.withdrawFrom(await auction.getAddress()),
      ).to.not.emit(auction, "Withdrawal");

      expect(await auction.pendingReturns(await rejectingBidder.getAddress())).to.equal(
        oneEth,
      );
    });
  });

  describe("ending the auction", function () {
    it("rejects ending before the deadline", async function () {
      const { auction } = await loadFixture(deployAuctionFixture);

      await expect(auction.auctionEnd()).to.be.revertedWithCustomError(
        auction,
        "AuctionNotYetEnded",
      );
    });

    it("ends once, emits the result, and transfers the winning bid to the beneficiary", async function () {
      const { auction, beneficiary, bidderA, bidderB } =
        await loadFixture(deployAuctionFixture);

      await auction.connect(bidderA).bid({ value: oneEth });
      await auction.connect(bidderB).bid({ value: twoEth });
      await time.increaseTo(await auction.auctionEndTime());

      const beneficiaryBalanceBefore = await ethers.provider.getBalance(
        beneficiary.address,
      );
      const auctionBalanceBefore = await ethers.provider.getBalance(
        await auction.getAddress(),
      );

      const endAuction = auction.auctionEnd();

      await expect(endAuction)
        .to.emit(auction, "AuctionEnded")
        .withArgs(bidderB.address, twoEth);

      expect(auctionBalanceBefore).to.equal(oneEth + twoEth);
      expect(await ethers.provider.getBalance(await auction.getAddress())).to.equal(
        oneEth,
      );
      expect(await ethers.provider.getBalance(beneficiary.address)).to.equal(
        beneficiaryBalanceBefore + twoEth,
      );
      expect(await auction.ended()).to.equal(true);
    });

    it("rejects duplicate end calls after finalization", async function () {
      const { auction, bidderA } = await loadFixture(deployAuctionFixture);

      await auction.connect(bidderA).bid({ value: oneEth });
      await time.increaseTo(await auction.auctionEndTime());
      await auction.auctionEnd();

      await expect(auction.auctionEnd()).to.be.revertedWithCustomError(
        auction,
        "AuctionEndAlreadyCalled",
      );
    });
  });
});
