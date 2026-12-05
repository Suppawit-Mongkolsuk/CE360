/*
 * ============================================================
 *  โจทย์ข้อ 2 ✍️  PiggyBank2 = PiggyBank + เวลา + เป้า + ถอนเงิน
 * ============================================================
 *  copy โค้ดข้อ 1 มาวางข้างล่างได้ แล้วแก้ตามนี้
 *  (contract ชื่อ PiggyBank2 — ห้ามซ้ำกับ PiggyBank)
 *
 *  ของเดิมจากข้อ 1 (เหมือนเดิมทุกอย่าง)
 *   owner, goal, label, isOpen, enum BankState { SAVING, FULL, CLOSED } + state,
 *   savings, event Deposited, event Closed,
 *   modifier onlyOwner / notOwner / whenOpen (ข้อความ error เดิม), getSaving()
 *
 *  🆕 ข้อมูลเพิ่ม (public)
 *   - unlockTime    เวลาที่ปิดกระปุกได้
 *   - totalSaved    ยอดรวมของทุกคน
 *   - goalReached   ถึงเป้าแล้วหรือยัง (bool)
 *
 *  🆕 event
 *   - Withdrawn(address who, uint256 amount, uint256 timestamp)
 *
 *  🆕 constructor(_goal, _label, _duration)
 *   - ทำ 5 อย่างเดิม
 *   - unlockTime = ตอนนี้ + _duration วินาที
 *
 *  deposit()  (เพิ่มจากเดิม)
 *   - บวกยอดเข้า totalSaved ด้วย
 *   - ถ้า totalSaved ถึง goal (>=) -> state = FULL และ goalReached = จริง
 *
 *  closeBank()  (เพิ่มจากเดิม)
 *   - ถ้ายังไม่ถึง unlockTime -> "Too early"
 *
 *  🆕 withdraw()   ** ต้องเรียง เช็ค → จด → ส่ง **
 *   - กระปุกยังเปิดอยู่ -> "Bank is still open"     (ห้ามทุกคน)
 *   - ถ้าคนเรียกเป็น owner:
 *       · ยังไม่ถึงเป้า -> "Goal not reached"
 *       · ได้เงิน = totalSaved ทั้งหมด
 *       · ถ้าเงินเป็น 0 -> "Nothing to withdraw"
 *       · ตั้ง totalSaved = 0
 *   - ถ้าเป็นคนอื่น:
 *       · ถึงเป้าแล้ว -> "Goal reached"   (เงินเป็นของ owner แล้ว)
 *       · ได้เงิน = ยอดที่ตัวเองฝาก
 *       · ถ้าเป็น 0 -> "Nothing to withdraw"
 *       · ตั้งยอดตัวเองเป็น 0
 *   - ส่งเงิน, ส่งไม่ได้ -> "Failed to send Ether"
 *   - emit Withdrawn
 *
 *  รัน test:  npx hardhat test test/practice/p2-PiggyBank2.ts   (16 ข้อ)
 *
 *  เช็คก่อนส่ง:  ☐ ชื่อตรงโจทย์ทุกตัว (copy จากตรงนี้)  ☐ ;  ☐ ตัวเล็ก/ใหญ่
 *               ☐ = 0 อยู่ก่อน call  ☐ withdraw ไม่ใส่ payable
 * ============================================================
 */

// ↓↓↓ เขียนโค้ดตั้งแต่ตรงนี้ ↓↓↓

// SPDX-License-Identifier: SEE LICENSE IN LICENSE 
pragma solidity >=0.8.0 < 0.9.0;
contract PiggyBank2 { 
  address payable public owner;
  uint256 public goal; // หน่วย 
  string public label; // name 
  bool public isOpen; //เปิดอยุ่ไหม
  uint256 public unlockTime;
  uint256 public totalSaved; //ผลรวมทุกคน
  bool public goalReached;// เป้าหมาย 
  mapping (address => uint256) public savings; // สมุดจด address แต่ละคนฝากไว้เท่าไหร่

  enum BankState { SAVING, FULL, CLOSED }
  BankState public state; 

  

  modifier onlyOwner(){
    require(msg.sender == owner ,"Only owner"); 
    _;
  }
  modifier notOwner(){
    require(msg.sender != owner , "Owner cannot deposit");
    _;
  } 
  modifier whenOpen(){ 
    require(isOpen == true , "Bank is closed");
    _;
  } 

  constructor (uint256 _goal , string memory _label , uint256 _duration){
    owner = payable(msg.sender);
    goal = _goal;
    label = _label;
    isOpen = true;
    state = BankState.SAVING;
    unlockTime = block.timestamp + _duration;
  }

  event Deposited(address saver, uint256 amount, uint256 timestamp);
  event Closed(uint256 timestamp);
  event Withdrawn(address who, uint256 amount, uint256 timestamp);




  function deposit() external payable notOwner() whenOpen(){ // ฝาก
    require(msg.value != 0 , "Must send ETH");
    savings[msg.sender] += msg.value;
    totalSaved += msg.value; // บวกได้เลยเพราะเป็นผลรวมไม่ต้องการรู้ว่าเป้นของใคร 
    if(totalSaved >= goal){
      state = BankState.FULL;
      goalReached = true;
    }
    emit Deposited(msg.sender, msg.value, block.timestamp);
  }

  function getSaving(address saver) external view returns(uint256){ // ดู
    return savings[saver];
  }

  function closeBank() external onlyOwner() whenOpen() {  //ปิด
    require(block.timestamp >= unlockTime , "Too early"); // เจ้าของจะปิดกระปุกได้ต่อเมื่อถึงเวลา เเล้วเท่านั้น 
    isOpen = false;
    state = BankState.CLOSED;
    emit Closed(block.timestamp);
  }

 function withdraw() external{ //ถอน 
    uint256 amount;

    require(!isOpen ,"Bank is still open");
    if(msg.sender == owner){
      require(goalReached ,"Goal not reached");
      amount = totalSaved;
      require(amount != 0 , "Nothing to withdraw");
      totalSaved = 0;


    } else {
      require(!goalReached , "Goal reached" ); // หรือก็คือเงินเป็นของ owner เเล้ว
      amount = savings[msg.sender];
      require(amount != 0 , "Nothing to withdraw");
      savings[msg.sender] = 0; 

    }

    (bool sent, ) = payable(msg.sender).call{value : amount}(""); //จะไว้นอกหรือใน if ก็ได้
    require(sent , "Failed to send Ether");
    emit Withdrawn(msg.sender , amount , block.timestamp);
 }
}

