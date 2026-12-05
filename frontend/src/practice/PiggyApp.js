// =====================================================================
//  โจทย์ App: เชื่อมหน้าเว็บกับ PiggyBank2 (ตรวจด้วยการอ่าน ไม่ต้องรัน)
//
//  - เติม ____ ให้ครบ (ข้อ 1-3, 5)
//  - ข้อ 4 เขียนเอง 2 บรรทัด
//  - 🐛 จับผิด: มี 1 บรรทัดในไฟล์นี้ที่ทำให้เว็บ "ไม่เคยได้ยิน" ตอนมีคนฝาก หาแล้วแก้
//
//  ทวน PiggyBank2:
//    deposit() payable · withdraw() · getSaving(address) view
//    event Deposited(address saver, uint256 amount, uint256 timestamp)
//
//  ของใหม่ 2 ตัว (ใช้ได้เลย):
//    signer.getAddress()     -> address ของคนที่กดเว็บ (เหมือน alice.address ใน test)
//    ethers.formatEther(wei) -> แปลง wei กลับเป็น ether ไว้โชว์ (ตรงข้ามกับ parseEther)
// =====================================================================
import { ethers } from "ethers";
import PiggyContract from "../artifacts/contracts/practice/PiggyBank2.sol/PiggyBank2.json";

const contractAddress = "0x5FbDB2315678afecb367f032d93F642f64180aa3"; // address ตู้ที่ deploy แล้ว
const DEPOSITED_EVENT = "Deposited";

let provider;
let signer;
let contract;

// 1) ต่อกับ chain ผ่าน MetaMask -> หาคนกด -> สร้างรีโมทตู้ -> ตั้งหูฟังประกาศ
async function connect() {
  provider = new ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  contract = new ethers.Contract(contractAddress,PiggyContract.abi,signer);
  contract.on(DEPOSITED_EVENT, handleDeposited);
}

// 2) อ่านยอดของตัวเอง แล้วโชว์เป็น ether
async function showMySaving() {
  const me = await signer.getAddress();
  const s = await contract.getSaving(me);
  console.log("My saving:", ethers.formatEther(s), "ETH"); // formatEther เเปลง wei -> ETF
}

// 3) ฝากเงิน: amountText เป็นสตริงหน่วย ether จากช่องกรอก เช่น "0.5"
async function deposit(amountText) {
  const tx = await contract.deposit({ value: ethers.parseEther(amountText) });
  await tx.wait();
}

// 4) ถอนเงิน: เขียนเอง 2 บรรทัด (สั่งถอน + รอใบเสร็จ)
async function withdraw() {
  const tx = await contract.withdraw();
  await tx.wait();

}

// 5) ได้ยินประกาศ Deposited แล้วทำอะไร: ตั้งชื่อพารามิเตอร์ 3 ตัว ให้เรียงตาม event
const handleDeposited = (saver, amount, timestamp) => {
  console.log(saver, "deposited", ethers.formatEther(amount), "ETH at", timestamp);
};

export { connect, showMySaving, deposit, withdraw };
