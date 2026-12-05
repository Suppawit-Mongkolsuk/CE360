// SPDX-License-Identifier: SEE LICENSE IN LICENSE
pragma solidity >=0.8.0 < 0.9.0;

// ===== แม่: แม่แบบ deploy เองไม่ได้ =====
abstract contract Bank {
  struct Info { string label; uint256 goal; }      // ก้อนข้อมูลหลายตัว
  enum BankState { SAVING, FULL, CLOSED }          // 0, 1, 2

  event Deposited(address saver, uint256 amount, uint256 timestamp);
  event Closed(uint256 timestamp);
  event Withdrawn(address who, uint256 amount, uint256 timestamp);

  // หัว function อย่างเดียว: virtual + ปิดด้วย ;
  function deposit() virtual external payable;
  function getSaving(address saver) virtual external view returns (uint256);
  function getInfo() virtual external view returns (string memory, uint256); // คืน 2 ค่า
  function closeBank() virtual external;
  function withdraw() virtual external;
}

// ===== ลูก: is แม่ + override ทุกตัว =====
contract PiggyFinal is Bank {
  address payable public owner;
  Info public info;                                // struct แทน goal/label
  uint256 public unlockTime;
  uint256 public totalSaved;                       // ยอดรวมทุกคน
  bool public goalReached;
  mapping(address => uint256) public savings;      // ใครฝากเท่าไหร่
  BankState public state;

  modifier onlyOwner() {
    require(msg.sender == owner, "Only owner");
    _;
  }
  modifier notOwner() {
    require(msg.sender != owner, "Owner cannot deposit");
    _;
  }
  modifier whenOpen() {
    require(state != BankState.CLOSED, "Bank is closed");   // เช็ค enum แทน bool
    _;
  }

  constructor(uint256 _goal, string memory _label, uint256 _duration) {
    owner = payable(msg.sender);                   // คน deploy = owner
    info = Info(_label, _goal);                    // สร้าง struct เรียงตามลำดับใน struct
    state = BankState.SAVING;
    unlockTime = block.timestamp + _duration;      // เวลาตอนนี้ + ระยะล็อก
  }

  // รับเงิน: เช็ค -> จด -> emit
  function deposit() external payable override notOwner whenOpen {
    require(msg.value != 0, "Must send ETH");
    savings[msg.sender] += msg.value;
    totalSaved += msg.value;
    if (totalSaved >= info.goal) {                 // อ่าน field ใน struct ด้วย .
      state = BankState.FULL;
      goalReached = true;
    }
    emit Deposited(msg.sender, msg.value, block.timestamp);
  }

  function getSaving(address saver) external view override returns (uint256) {
    return savings[saver];
  }

  function getInfo() external view override returns (string memory, uint256) {
    return (info.label, info.goal);                // คืน 2 ค่าใส่วงเล็บ
  }

  function closeBank() external override onlyOwner whenOpen {
    require(block.timestamp >= unlockTime, "Too early");   // ถึงเวลาแล้ว = >=
    state = BankState.CLOSED;
    emit Closed(block.timestamp);
  }

  // ถอนเงิน: เช็ค -> ตั้ง 0 -> ส่งเงิน (CEI) | ห้ามใส่ payable
  function withdraw() external override {
    uint256 amount;                                // ประกาศก่อน if เพราะใช้หลัง if
    require(state == BankState.CLOSED, "Bank is still open");
    if (msg.sender == owner) {
      require(goalReached, "Goal not reached");    // ถึงเป้า -> owner เอาหมด
      amount = totalSaved;
      require(amount != 0, "Nothing to withdraw");
      totalSaved = 0;
    } else {
      require(!goalReached, "Goal reached");       // ไม่ถึงเป้า -> คนฝากเอาคืน
      amount = savings[msg.sender];
      require(amount != 0, "Nothing to withdraw");
      savings[msg.sender] = 0;
    }
    (bool sent, ) = payable(msg.sender).call{value: amount}("");
    require(sent, "Failed to send Ether");
    emit Withdrawn(msg.sender, amount, block.timestamp);
  }
}
