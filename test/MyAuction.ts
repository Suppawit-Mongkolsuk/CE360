import { expect } from "chai";
import { network } from "hardhat";
//const Product = require("../ignition/modules/product.json");
const Product =
{
    "Brand": "LnwZa:", // ชื่อแบรนด์สินค้า
    "SerialNumber": "SN123456", // หมายเลขซีเรียลของสินค้า
    "Duration": 5 // ระยะเวลาในการประมูล
};
const { ethers } = await network.create();

describe("MyAuction", function () {
  let MyAuction: any; // ประกาศตัวแปรเก็บ ContractFactory (พิมพ์แบบจำลองสัญญา)
  let myAuction: any; // ประกาศตัวแปรเก็บ Contract Instance ที่ดึงไปใช้งานจริงหลัง Deploy
  let owner: any; // ประกาศตัวแปรเก็บ Account ผู้สร้าง/เจ้าของสัญญา
  let bidders: any; // ประกาศตัวแปรเก็บ Array ของ Account ผู้ลงเข้าร่วมเสนอราคา (Bidders)
  let sampleBidAmount: any = [1, 1.2, 1.5, 2]; // กำหนดตัวเลขมูลค่าเสนอราคาจำลองในหน่วย Ether
  
  // แปลงค่าเงินจากหน่วย Ether ใน Array ข้างบนให้กลายเป็นหน่วย Wei (BigInt) ด้วย ethers.parseEther
  let sampleBidAmountInWei: any = sampleBidAmount.map((amount: number) =>
    ethers.parseEther(amount.toString()));

  beforeEach(async function () {
    console.log("Deploying MyAuction contract..."); // แสดงข้อความแจ้งเตือนสถานะการเริ่ม Deploy ใน Console
    // สร้างและสั่ง Deploy สัญญา MyAuction ขึ้นบล็อกเชนจำลอง พร้อมส่งพารามิเตอร์ 3 ตัวเข้าไปใน constructor
    myAuction = await ethers.deployContract("MyAuction", [
      Product.Brand,
      Product.SerialNumber,
      Product.Duration,
    ]);
    
    // ดึงรายการบัญชีผู้ใช้ (Signers) จาก Hardhat node โดยแยกตัวแรกเป็น owner และที่เหลือกระจายลงในอาร์เรย์ bidders
    [owner, ...bidders] = await ethers.getSigners();
  });

  // ตรวจสอบว่าสัญญาคืนค่าข้อมูลสินค้าถูกต้องหรือไม่
  it("Should return product information", async function () {
    // เรียกฟังก์ชัน getProductInfo() จาก Smart Contract เพื่อรับค่า brand และ serialNumber
    const [brand, serialNumber] = await myAuction.getProductInfo();
    
    // ตรวจสอบว่า brand ที่ได้ตรงกับข้อมูลตั้งต้นใน Product.Brand
    expect(brand).to.equal(Product.Brand);
    
    // ตรวจสอบว่า serialNumber ที่ได้ตรงกับข้อมูลตั้งต้นใน Product.SerialNumber
    expect(serialNumber).to.equal(Product.SerialNumber);
  });

  // ตรวจสอบว่าผู้เสนอราคาสามารถส่งบิดเข้ามาได้ถูกต้องหรือไม่
  it("Should allow bidders to place bids", async function () { 
    // วนลูปตามจำนวนยอดเงินประมูลจำลองที่มีในอาร์เรย์ sampleBidAmountInWei
    for (let i=0; i < sampleBidAmountInWei.length; i++) {
      // เชื่อมต่อสัญญากับ Account ผู้เสนอราคาคนที่ i
      const ct = await myAuction.connect(bidders[i]);
      
      // เรียกฟังก์ชัน bid() พร้อมส่งจำนวนเงินประมูลประจำรอบนั้นไปด้วย
      const tx = await ct.bid({ value: sampleBidAmountInWei[i] });
      
      // รอให้ Transaction ถอนลงบล็อกเชนสำเร็จและรับใบเสร็จ
      const receipt = await tx.wait();
      
      // ตรวจสอบว่าสถานะ Transaction สำเร็จหรือไม่
      expect(receipt.status).to.equal(1);
      
      // ดึงค่ายอดประมูลที่สูงที่สุด
      const highestBid = await myAuction.highestBid();
      
      // ดึงยอดประมูลของผู้ใช้คนที่ i จากฟังก์ชัน getBid
      const bidAmount = await myAuction.getMyBid(bidders[i].address);
      
      // เช็คว่ายอดที่ผู้ใช้ใส่ลงไป ตรงกับยอดที่บันทึกในสัญญาหรือไม่
      expect(bidAmount).to.equal(sampleBidAmountInWei[i]);
      
      // เช็คว่ายอดประมูลสูงสุดของสัญญา อัปเดตตรงกับยอดล่าสุดที่ส่งไปหรือไม่
      expect(highestBid).to.equal(sampleBidAmountInWei[i]);
    }
  });
  
  // แปลงเลข enum สถานะใน contract เป็นชื่อ (ลำดับตรงกับ enum AuctionState ใน Auction.sol)
  const AUCTION_STATES = { STARTED: 0, ENDED: 1, CANCELLED: 2 };
  // ฟังก์ชันหน่วงเวลา (หน่วยวินาที) ใช้รอให้ครบระยะเวลาประมูล
  const delayInSeconds = (ms: number) => new Promise(resolve => setTimeout(resolve, ms  * 1000));
  // ทดสอบการปิดการประมูล
  it("end the auction", async function () {
    // เชื่อมต่อสัญญากับ Account owner (เพราะ endAuction เรียกได้เฉพาะ owner)
    const ct = await myAuction.connect(owner);
    await delayInSeconds(Product.Duration + 3); // รอให้เวลาผ่านไปตามระยะเวลาที่กำหนดใน Product.Duration
    // เรียกฟังก์ชัน endAuction() เพื่อจบการประมูล
    const tx = await ct.endAuction();
    // รอให้ Transaction ลงบล็อกเชนสำเร็จและรับใบเสร็จ
    const receipt = await tx.wait();
    // ตรวจสอบว่าสถานะ Transaction สำเร็จหรือไม่
    expect(receipt.status).to.equal(1);
    // ดึงสถานะการประมูลจากสัญญา
    const auctionState = await ct.STATE();
    // เช็คว่าสถานะเปลี่ยนเป็น ENDED แล้ว
    expect(auctionState).to.equal(AUCTION_STATES.ENDED);
  });

  // ทดสอบการยกเลิกการประมูล
  it("should cancel the auction", async function () {
    // เชื่อมต่อสัญญากับ Account owner (เพราะ cancelAuction เรียกได้เฉพาะ owner)
    const ct = await myAuction.connect(owner);
    // เรียกฟังก์ชัน cancelAuction() เพื่อยกเลิกการประมูล
    const tx = await ct.cancelAuction();
    // รอให้ Transaction ลงบล็อกเชนสำเร็จและรับใบเสร็จ
    const receipt = await tx.wait();
    // ตรวจสอบว่าสถานะ Transaction สำเร็จหรือไม่
    expect(receipt.status).to.equal(1);
    // ดึงสถานะการประมูลจากสัญญา
    const auctionState = await ct.STATE();
    // เช็คว่าสถานะเปลี่ยนเป็น CANCELLED แล้ว
    expect(auctionState).to.equal(AUCTION_STATES.CANCELLED);
  });

  // ทดสอบการถอนเงินประมูลคืน/ถอนรายได้

  // ทดสอบการถอนเงินหลังจบการประมูล: คนแพ้ได้เงินคืน, owner ได้ยอดของผู้ชนะ
  it("should make a withdrawal after auction ends", async function () {
    let ct, tx, receipt; // ตัวแปรเก็บ contract ที่ connect แล้ว, transaction และใบเสร็จ
    // ให้ bidder ทุกคน bid ตามยอดใน sampleBidAmountInWei (คนสุดท้าย bid สูงสุด = ผู้ชนะ)
    for (let i = 0; i < sampleBidAmountInWei.length; i++) {
        ct = await myAuction.connect(bidders[i]); // เชื่อมต่อสัญญากับ Account ผู้เสนอราคาคนที่ i
        tx = await ct.bid({ value: sampleBidAmountInWei[i] }); // bid พร้อมส่งเงิน
        receipt = await tx.wait(); // รอให้ Transaction สำเร็จ
    }

    await delayInSeconds(Product.Duration + 3); // รอให้ครบระยะเวลาประมูล
    ct = myAuction.connect(owner); // เชื่อมต่อสัญญากับ Account owner
    tx = await ct.endAuction(); // จบการประมูล
    receipt = await tx.wait(); // รอให้ Transaction สำเร็จ

    let i;
    // คนแพ้ประมูล (ทุกคนยกเว้นคนสุดท้าย) ถอนเงิน -> balance ต้องเพิ่มขึ้นเท่ายอดที่ตัวเอง bid
    for (i = 0; i < sampleBidAmountInWei.length - 1; i++) {
        ct = await myAuction.connect(bidders[i]); // เชื่อมต่อสัญญากับ Account ผู้เสนอราคาคนที่ i
        await expect(ct.withdraw()).to.changeEtherBalance(ethers, bidders[i], sampleBidAmountInWei[i]);
    }

    // owner ถอนเงิน -> balance ต้องเพิ่มขึ้นเท่ายอดของผู้ชนะ (ยอดสุดท้าย = highestBid)
    ct = myAuction.connect(owner); // เชื่อมต่อสัญญากับ Account owner
    await expect(ct.withdraw()).to.changeEtherBalance(
        ethers,
        owner,
        sampleBidAmountInWei[sampleBidAmountInWei.length - 1]
    );
});

// ทดสอบการถอนเงินหลังยกเลิกการประมูล: ทุกคนได้เงินคืน, owner ถอนไม่ได้
it("should make a withdrawal after auction is cancelled", async function () {
    let ct, tx, receipt; // ตัวแปรเก็บ contract ที่ connect แล้ว, transaction และใบเสร็จ
    // ให้ bidder ทุกคน bid ตามยอดใน sampleBidAmountInWei
    for (let i = 0; i < sampleBidAmountInWei.length; i++) {
        ct = myAuction.connect(bidders[i]); // เชื่อมต่อสัญญากับ Account ผู้เสนอราคาคนที่ i
        tx = await ct.bid({ value: sampleBidAmountInWei[i] }); // bid พร้อมส่งเงิน
        receipt = await tx.wait(); // รอให้ Transaction สำเร็จ
    }

    ct = myAuction.connect(owner); // เชื่อมต่อสัญญากับ Account owner
    tx = await ct.cancelAuction(); // ยกเลิกการประมูล
    receipt = await tx.wait(); // รอให้ Transaction สำเร็จ

    let i;
    // bidder ทุกคน (รวมคนที่ bid สูงสุด) ถอนเงิน -> balance ต้องเพิ่มขึ้นเท่ายอดที่ตัวเอง bid
    for (i = 0; i < sampleBidAmountInWei.length; i++) {
        ct = myAuction.connect(bidders[i]); // เชื่อมต่อสัญญากับ Account ผู้เสนอราคาคนที่ i
        await expect(ct.withdraw()).to.changeEtherBalance(ethers, bidders[i], sampleBidAmountInWei[i]);
    }

    ct = await myAuction.connect(owner); // เชื่อมต่อสัญญากับ Account owner
    // owner ถอนเงินต้องไม่ได้ -> ต้อง revert ด้วยข้อความจาก require ใน withdraw()
    await expect(ct.withdraw()).to.be.revertedWith("Owner can only withdraw after auction ended");
  });
});