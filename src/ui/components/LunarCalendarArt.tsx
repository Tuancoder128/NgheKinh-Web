import { useId } from 'preact/hooks';

// Hình trang trí của tờ lịch (LunarCalendar.tsx), vẽ theo ảnh mẫu người dùng đưa (26/12/2026): hoa sen nhỏ dưới tháng,
// năm; hai nhánh lượn ở hai mép trên thanh thứ; sóng và hoa sen to ở đáy. Màu lấy từ biến --paper-… của tờ lịch.

/** Hoa sen nhỏ giữa đường kẻ dưới tháng, năm. */
export function LotusMark() {
  return (
    <svg class="lunar-calendar__mark" viewBox="226 126 600 368" aria-hidden="true">
      <path d="M526 132C478 185 443 250 443 320C443 392 478 452 526 482C574 452 614 392 614 320C614 250 574 185 526 132Z" />
      <path d="M370 180C395 190 425 208 447 228C428 262 424 300 426 335C430 380 440 420 460 448C400 405 360 345 356 270C355 235 360 205 370 180ZM682 180C657 190 627 208 605 228C624 262 628 300 626 335C622 380 612 420 592 448C652 405 692 345 696 270C697 235 692 205 682 180Z" />
      <path d="M232 302C275 298 315 302 347 318C362 385 420 450 490 485C440 500 375 490 330 455C285 420 252 360 232 302ZM820 302C777 298 737 302 705 318C690 385 632 450 562 485C612 500 677 490 722 455C767 420 800 360 820 302Z" />
    </svg>
  );
}

/** Hai nhánh lượn màu đào ở hai mép tờ lịch, mọc lên từ thanh thứ. */
export function PaperHills() {
  return (
    <>
      <svg class="lunar-calendar__hill lunar-calendar__hill--start" viewBox="0 0 120 90" aria-hidden="true">
        <path d="M0 0C25 20 40 55 60 65C85 80 105 82 120 90H0Z" />
      </svg>
      <svg class="lunar-calendar__hill lunar-calendar__hill--end" viewBox="0 0 107 127" aria-hidden="true">
        <path d="M107 0C77 12 62 47 47 77C32 107 12 122 0 127H107Z" />
      </svg>
    </>
  );
}

/** Đáy tờ lịch: sóng nhạt chạy hết bề ngang, hoa sen ở góc phải, dưới hàng ngày cuối (hàng đó luôn trống ở bên phải). */
export function PaperPond() {
  const id = useId();
  const petal = `url(#${id}-petal)`;
  return (
    <>
      <svg class="lunar-calendar__waves" viewBox="0 0 1190 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 78C50 58 100 41 163 41C270 41 330 82 438 82C560 82 680 10 788 10C860 10 900 30 960 40C1040 50 1130 40 1190 16V100H0Z" />
        <path class="lunar-calendar__wave" d="M600 100C660 80 720 66 788 66C880 66 940 90 1040 92C1060 96 1070 98 1076 100Z" />
      </svg>
      <svg class="lunar-calendar__lotus" viewBox="80 116 1012 484" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-petal`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="#fbdcac" />
            <stop offset="1" stop-color="#f4cb8c" />
          </linearGradient>
        </defs>
        <path fill="#ecca8e" d="M88 484C170 452 270 455 400 497L470 566C400 600 200 590 88 484Z" />
        <g fill={petal} stroke="#fff4df" stroke-width="5" stroke-linejoin="round">
          <path d="M328 307C380 297 440 305 480 338C500 400 555 455 632 480L625 491C560 493 500 490 450 470C390 440 355 370 328 307Z" />
          <path d="M1086 305C1040 293 990 305 955 332C930 390 880 440 818 470L820 491C900 491 950 485 1000 455C1045 425 1070 365 1086 305Z" />
          <path d="M511 177C485 225 473 262 478 310C488 385 555 455 632 480C598 440 574 395 574 330C574 295 580 265 592 238C570 212 543 191 511 177Z" />
          <path d="M955 167C915 178 880 200 855 236C868 290 862 370 820 440L818 470C900 420 950 340 958 265C961 230 960 195 955 167Z" />
          <path d="M643 162C600 205 574 265 574 330C574 395 598 440 632 480L690 450C660 420 637 370 637 310C638 265 655 228 684 196C672 184 658 172 643 162Z" />
          <path d="M769 122C700 175 638 230 637 310C637 370 660 420 690 450L815 440C850 390 865 340 862 290C858 225 815 165 769 122Z" />
          <path d="M357 535C410 495 480 483 560 488C600 490 625 494 645 500L655 522C600 560 520 578 460 566C420 558 385 545 357 535Z" />
          <path d="M1050 540C1010 495 950 483 880 488C850 490 830 494 808 500L772 532C830 585 900 595 960 583C1000 574 1030 557 1050 540Z" />
          <path fill="#f3c680" d="M738 368C700 400 640 420 635 472C633 515 675 545 725 545C780 545 820 510 818 465C812 420 765 400 738 368Z" />
        </g>
      </svg>
    </>
  );
}
