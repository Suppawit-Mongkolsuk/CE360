// SPDX-License-Identifier: SEE LICENSE IN LICENSE
// บอก license ของโค้ด (compiler จะเตือนถ้าไม่มีบรรทัดนี้)
pragma solidity >=0.8.0 < 0.9.0;
// กำหนดเวอร์ชัน compiler ที่ใช้ได้: ตั้งแต่ 0.8.0 แต่ต่ำกว่า 0.9.0

// abstract contract = แม่แบบ (deploy เองไม่ได้)
// ประกาศแค่ว่าต้องมี function/event อะไรบ้าง ส่วนการทำงานจริงไปเขียนใน MyAuction.sol
abstract contract Auction {
   //เจ้าของ
   // address payable = address ที่รับ ETH ได้, public = Solidity สร้าง getter owner() ให้อัตโนมัติ
   address payable public owner ;
   //รายละเอียดสินค้า
   // struct = รวมข้อมูลหลายตัวเป็นก้อนเดียว
   struct Product {
     string Brand; // ชื่อแบรนด์
     string SerialNumber; // หมายเลขซีเรียล
   }
   //สถานะการประมูล
   // enum = ชุดค่าคงที่ เก็บเป็นตัวเลข: STARTED=0, ENDED=1, CANCELLED=2
   enum AuctionState { STARTED , ENDED , CANCELLED }
    //client funtion

    // หมายเหตุ keyword ของ function:
    // virtual  = ให้ contract ลูก (MyAuction) override เขียนการทำงานจริงได้
    // external = เรียกได้จากภายนอก contract เท่านั้น (เช่นจาก frontend/test)
    // payable  = รับ ETH มาพร้อมการเรียกได้ (เข้าถึงผ่าน msg.value)
    // view     = อ่านข้อมูลอย่างเดียว ไม่แก้ state

    //ยื่นประมูล | ส่งเงินมาด้วย
    function bid() virtual external payable ;
    //ดูรายยอดเงินที่ประมูลของตัวเองและผู้อื่น
    // รับ address ของผู้ประมูล คืนยอดเงินที่ bid (หน่วย wei)
    function getMyBid(address bidder) virtual external view returns(uint256);


    //owner function
    //จบการประมูล
    function endAuction()  virtual external ;

    //ยกเลิกการประมูล
    function cancelAuction() virtual external ;



    //ระบบกลาง | shared function
    //ถอนเงิน
    function withdraw() virtual external ;

    //ดูรายละเอียดสินค้า
    // คืนค่า 2 ตัว: (Brand, SerialNumber)
    function getProductInfo()  virtual external view returns(string memory , string memory);



    //event
    // event = log ที่บันทึกลง blockchain เมื่อสั่ง emit
    // frontend subscribe event เหล่านี้เพื่ออัปเดตหน้าจอแบบ real-time
    //มีการยื่นประมูล (Bidevent)
    event BidEvent(address bidder , uint256 amount , uint256 timestamp ); //ผู้ประมูล , จำนวนเงิน , เวลาในblockchain
    //มีการสินสุดการประมูล (ended event)
    event EndEvent(string message , uint256 timestamp ); //ข้อความ , เวลา
    //มีการยกเลิก
    event CancelEvent(string message , uint256 timestamp ); //ข้อความ , เวลา
    //มีการถอนเงิน
    event WithdrawnEvent(address withdraw, uint256 amount , uint256 timestamp ); //ผู้ถอน , จำนวนเงิน , เวลา


}
