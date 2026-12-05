/*
 * ============================================================
 *  โจทย์ข้อ 1 ✍️  เขียน PiggyBank ครึ่งแรก (เขียนเองทั้งไฟล์)
 * ============================================================
 *
 *  ไฟล์
 *   - มี SPDX license + pragma >=0.8.0 <0.9.0
 *   - contract ชื่อ PiggyBank
 *
 *  ข้อมูล (public ทุกตัว)
 *   - owner     เจ้าของ (address ที่รับเงินได้)
 *   - goal      เป้า หน่วย wei
 *   - label     ชื่อกระปุก
 *   - isOpen    เปิดอยู่ไหม
 *   - enum BankState { SAVING, FULL, CLOSED } + ตัวแปร state
 *   - savings   address แต่ละคนฝากไว้เท่าไหร่
 *
 *  event
 *   - Deposited(address saver, uint256 amount, uint256 timestamp)
 *   - Closed(uint256 timestamp)
 *
 *  modifier (ข้อความ error ต้องตรงทุกตัว)
 *   - onlyOwner   -> "Only owner"
 *   - notOwner    -> "Owner cannot deposit"   (ห้ามเจ้าของ)
 *   - whenOpen    -> "Bank is closed"
 *
 *  constructor(_goal, _label)
 *   - คน deploy = owner, ตั้ง goal, label, isOpen = จริง, state = SAVING
 *
 *  function
 *   1. deposit()
 *        - เจ้าของห้ามฝาก, ฝากได้เฉพาะตอนเปิด
 *        - ส่งมา 0 -> "Must send ETH"
 *        - บันทึกยอด แล้ว emit Deposited
 *   2. getSaving(address saver)   ถามยอดของคนนั้น
 *   3. closeBank()
 *        - เจ้าของเท่านั้น, เฉพาะตอนยังเปิด
 *        - isOpen = เท็จ, state = CLOSED, emit Closed
 *
 *  (ยังไม่ต้องเขียน withdraw — ข้อ 2)
 *
 *  รัน test:  npx hardhat test test/practice/p1-PiggyBank.ts
 *
 *  เช็คก่อนส่ง:  ☐ SPDX  ☐ ; ทุกบรรทัด  ☐ ตัวเล็ก/ใหญ่ตรงกับที่ประกาศ  ☐ ไม่มีช่องว่างเกินใน " "
 * ============================================================
 */

// ↓↓↓ เขียนโค้ดตั้งแต่ตรงนี้ ↓↓↓

// SPDX-License-Identifier: SEE LICENSE IN LICENSE 
pragma solidity >=0.8.0 < 0.9.0;
contract PiggyBank { 
  address payable public owner;
  uint256 public goal; // หน่วย 
  string public label; // name 
  bool public isOpen; //เปิดอยุ่ไหม
  uint256 public unlockTime;
  mapping (address => uint256) public savings; // สมุดจด address แต่ละคนฝากไว้เท่าไหร่

  enum BankState { SAVING, FULL, CLOSED }
  BankState public state; 

  

  modifier onlyOwner(){
    require(msg.sender == owner ,"Only owner"); 
    _;
  }
  modifier noOwner(){
    require(msg.sender != owner , "Owner cannot deposit");
    _;
  } 
  modifier whenOpen(){ 
    require(isOpen == true , "Bank is closed");
    _;
  } 

  constructor (uint256 _goal , string memory _label){
    owner = payable(msg.sender);
    goal = _goal;
    label = _label;
    isOpen = true;
    state = BankState.SAVING;
  }

  event Deposited(address saver, uint256 amount, uint256 timestamp);
  event Closed(uint256 timestamp);


  function deposit() external payable noOwner() whenOpen(){ 
    require(msg.value != 0 , "Must send ETH");
    savings[msg.sender] += msg.value;
    emit Deposited(msg.sender, msg.value, block.timestamp);
  }

  function getSaving(address saver) external view returns(uint256){
    return savings[saver];
  }

  function closeBank() external onlyOwner() whenOpen() { 
    require(block.timestamp >= unlockTime , "Too early"); // เจ้าของจะปิดกระปุกได้ต่อเมื่อถึงเวลา เเล้วเท่านั้น 
    isOpen = false;
    state = BankState.CLOSED;
    emit Closed(block.timestamp);
  }
}