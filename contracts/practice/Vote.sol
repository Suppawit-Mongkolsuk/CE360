// SPDX-License-Identifier: SEE LICENSE IN LICENSE
pragma solidity >=0.8.0 < 0.9.0;

// =====================================================================
//  ซ้อมระบบ 1: Vote (โหวตเสียค่าธรรมเนียม)
//  ตรวจ: พิมพ์ "เสร็จ" ในแชท
//
//  แม่ (VoteBase) เขียนให้แล้ว ห้ามแก้
//  ลูก (Vote) เติ้ลเขียนเองทั้งก้อนใต้แม่
// =====================================================================

abstract contract VoteBase {
  struct Candidate { string name; uint256 voteCount; }   // ผู้สมัคร: ชื่อ + คะแนน
  enum VoteState { OPEN, CLOSED }

  event Voted(address voter, uint256 candidateId, uint256 timestamp);
  event Closed(uint256 winnerId, uint256 timestamp);
  event Withdrawn(address who, uint256 amount, uint256 timestamp);

  // owner เพิ่มผู้สมัคร (ตอนยังเปิด) -> ได้เลข id 0, 1, 2, ... ตามลำดับ
  function addCandidate(string memory _name) virtual external;

  // คนทั่วไปโหวต 1 ครั้ง ต้องจ่าย fee พอดีเป๊ะ
  // เช็คตามลำดับ: owner ห้ามโหวต -> ต้องเปิดอยู่ -> โหวตซ้ำไม่ได้ -> id ต้องมีจริง -> fee ต้องตรง
  // โหวตแล้ว: ถ้าคะแนนคนนี้ "มากกว่า" คนที่นำอยู่ -> คนนี้นำแทน (เท่ากันไม่เปลี่ยน)
  function vote(uint256 _id) virtual external payable;

  // ดูผู้สมัคร: คืน ชื่อ, คะแนน
  function getCandidate(uint256 _id) virtual external view returns (string memory, uint256);

  // owner ปิดโหวต ต้องเปิดอยู่ + ถึงเวลาแล้ว -> ประกาศ id ผู้ชนะ
  function closeVote() virtual external;

  // owner ถอน fee ทั้งหมดในตู้ ได้หลังปิดแล้วเท่านั้น
  function withdraw() virtual external;
}

// =====================================================================
//  ลูก: contract Vote  (เขียนต่อใต้บรรทัดนี้)
//
//  constructor(uint256 _fee, uint256 _duration)
//    คน deploy = owner, เริ่ม OPEN, หมดเวลา = ตอนนี้ + _duration
//
//  ตัวแปร public ที่ test จะเรียก (ชื่อต้องตรงเป๊ะ):
//    owner · fee · endTime · state · candidateCount · voted(address) · winnerId
//    candidates = mapping(uint256 => Candidate)
//
//  ข้อความ revert (ต้องตรงเป๊ะ):
//    "Only owner" · "Owner cannot vote" · "Vote is closed" · "Already voted"
//    "Invalid candidate" · "Wrong fee" · "Too early" · "Vote is still open"
//    "Nothing to withdraw" · "Failed to send Ether"
//
//  ใบ้: แก้ field ของ struct ใน mapping -> candidates[_id].voteCount
//       เงินทั้งหมดในตู้ -> address(this).balance
// =====================================================================

contract Vote is VoteBase {
  address payable public owner;
  uint256 public fee;
  uint256 public endTime;
  VoteState public state;
  uint256 public candidateCount;                    // มีผู้สมัครกี่คน = เบอร์ของคนถัดไป
  uint256 public winnerId;                          // เบอร์ที่นำอยู่
  mapping(address => bool) public voted;            // หมึกที่นิ้ว
  mapping(uint256 => Candidate) public candidates;  // เบอร์ -> ผู้สมัคร

  // modifier = เช็คที่ใช้ซ้ำหลาย function (มีแค่ 3 ตัว)
  modifier onlyOwner() {
    require(msg.sender == owner, "Only owner");
    _;
  }
  modifier notOwner() {
    require(msg.sender != owner, "Owner cannot vote");
    _;
  }
  modifier whenOpen() {
    require(state == VoteState.OPEN, "Vote is closed");
    _;
  }

  constructor(uint256 _fee, uint256 _duration) {
    owner = payable(msg.sender);
    fee = _fee;
    state = VoteState.OPEN;
    endTime = block.timestamp + _duration;
  }

  function addCandidate(string memory _name) external override onlyOwner whenOpen {
    candidates[candidateCount] = Candidate(_name, 0);   // ใส่ที่เบอร์ถัดไป คะแนนเริ่ม 0
    candidateCount++;                                   // เลื่อนเบอร์
  }

  // เช็ค -> จด -> emit (ลำดับ require ตาม spec)
  function vote(uint256 _id) external payable override notOwner whenOpen {
    require(!voted[msg.sender], "Already voted");       // ยังไม่มีหมึก
    require(_id < candidateCount, "Invalid candidate"); // เบอร์มีจริง
    require(msg.value == fee, "Wrong fee");             // จ่ายพอดีเป๊ะ
    voted[msg.sender] = true;                           // ป้ายหมึก
    candidates[_id].voteCount++;                        // +1 คะแนน
    if (candidates[_id].voteCount > candidates[winnerId].voteCount) {
      winnerId = _id;                                   // แซงแล้ว -> นำแทน
    }
    emit Voted(msg.sender, _id, block.timestamp);
  }

  function getCandidate(uint256 _id) external view override returns (string memory, uint256) {
    return (candidates[_id].name, candidates[_id].voteCount);
  }

  function closeVote() external override onlyOwner whenOpen {
    require(block.timestamp >= endTime, "Too early");   // ถึงเวลาแล้ว = >=
    state = VoteState.CLOSED;
    emit Closed(winnerId, block.timestamp);
  }

  // owner ถอน fee ทั้งหมด | ห้ามใส่ payable
  function withdraw() external override onlyOwner {
    require(state == VoteState.CLOSED, "Vote is still open");
    uint256 amount = address(this).balance;             // เงินทั้งหมดในตู้
    require(amount != 0, "Nothing to withdraw");
    (bool sent, ) = payable(msg.sender).call{value: amount}("");
    require(sent, "Failed to send Ether");
    emit Withdrawn(msg.sender, amount, block.timestamp);
  }
}
