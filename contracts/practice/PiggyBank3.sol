/*
 * ============================================================
 *  โจทย์ข้อ 3 🔍  หา bug — PiggyBank3
 * ============================================================
 *  เพื่อนเขียน PiggyBank3 มา กฎเหมือน PiggyBank2 (ข้อ 2) ทุกอย่าง
 *  แต่มี bug ซ่อนอยู่ 8 จุด
 *
 *   - 4 จุด compile ไม่ผ่าน   (compiler ช่วยชี้ได้)
 *   - 3 จุด compile ผ่านแต่ทำงานผิด  (test จับได้)
 *   - 1 จุด test จับไม่ได้ ต้องหาด้วยตา  (อันตรายสุด 💀)
 *
 *  วิธีทำ
 *   1. แก้ในไฟล์นี้เลย
 *   2. ทุกจุดที่แก้ ใส่ comment ท้ายบรรทัด:  // BUG: ผิดอะไร เพราะอะไร
 *   3. รัน:  npx hardhat test test/practice/p3-PiggyBank3.ts   (เป้า 20 passing)
 *   4. ผ่าน test แล้วยังต้องหาจุดที่ 8 ด้วยตาให้เจอ
 *
 *  ⚠️ ข้อห้าม: แก้ให้ถูกตาม "กฎ" — อย่าแก้แค่ให้ error หาย
 *     (เช่น ถ้า compiler บอกให้ใส่ payable ให้คิดก่อนว่าควรใส่จริงไหม)
 *
 *  กฎ (ทวนจากข้อ 2)
 *   - deposit: เจ้าของห้ามฝาก, ฝากได้ตอนเปิด, 0 ไม่ได้, บวกยอดสะสม,
 *              ถึงเป้า -> FULL + goalReached
 *   - closeBank: เจ้าของเท่านั้น, ตอนเปิด, ถึง unlockTime แล้ว (ตรงเวลาพอดีก็ได้)
 *   - withdraw: ห้ามตอนเปิด
 *       owner -> ต้องถึงเป้า, ได้ totalSaved
 *       คนฝาก -> ต้องไม่ถึงเป้า, ได้ยอดตัวเอง
 *       เช็ค → จด → ส่ง, emit Withdrawn(คนถอน, จำนวนที่ถอน, เวลา)
 * ============================================================
 */

// SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

contract PiggyBank3 {
    address payable public owner;
    uint256 public goal;
    string public label;
    bool public isOpen;
    uint256 public unlockTime;
    uint256 public totalSaved;
    bool public goalReached;

    enum BankState { SAVING, FULL, CLOSED }
    BankState public state;

    mapping(address => uint256) public savings;

    event Deposited(address saver, uint256 amount, uint256 timestamp);
    event Closed(uint256 timestamp);
    event Withdrawn(address who, uint256 amount, uint256 timestamp);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner"); // owner ประกาศพิมเล็ก 
        _;
    }

    modifier notOwner() {
        require(msg.sender != owner, "Owner cannot deposit");
        _;
    }

    modifier whenOpen() {
        require(isOpen, "Bank is closed");
        _; // ไม่มี _;
    }

    constructor(uint256 _goal, string memory _label, uint256 _duration) {
        owner = payable(msg.sender);
        goal = _goal;
        label = _label;
        isOpen = true;
        state = BankState.SAVING;
        unlockTime = block.timestamp + _duration;
    }

    function deposit() external payable notOwner whenOpen {
        require(msg.value > 0, "Must send ETH"); // ไม่มีตัวจบประโยค 
        savings[msg.sender] += msg.value; // ต้องใช้ += เข้าไปเก็บในสมุด 
        totalSaved += msg.value;
        if (totalSaved >= goal) {
            state = BankState.FULL;
            goalReached = true;
        }
        emit Deposited(msg.sender, msg.value, block.timestamp);
    }

    function getSaving(address saver) external view returns (uint256) {
        return savings[saver];
    }

    function closeBank() external onlyOwner whenOpen {
        require(block.timestamp >= unlockTime, "Too early");
        isOpen = false;
        state = BankState.CLOSED;
        emit Closed(block.timestamp);
    }

    function withdraw() external {
        require(!isOpen, "Bank is still open");
        uint256 amount;

        if (msg.sender == owner) {
            require(goalReached, "Goal not reached"); // ถ้าถึงเป้าก็คือ จริง 
            amount = totalSaved;
            require(amount > 0, "Nothing to withdraw");
            totalSaved = 0;
        } else { 
            require(!goalReached, "Goal reached"); 
            amount = savings[msg.sender];
            require(amount > 0, "Nothing to withdraw");
            savings[msg.sender] = 0; //จด 0 เอาไว้
        }

        (bool sent, ) = payable(msg.sender).call{value: amount}("");
        require(sent, "Failed to send Ether");


        emit Withdrawn(msg.sender, amount, block.timestamp); // ส้ง amount เเทนเพราะเป็นการดูว่าเงินเท่าไหร่ ไม่ใช่เเนบเงินมาเท่าไหร่ 
    }
}
