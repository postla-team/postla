'use client';

export const Logo = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      viewBox="0 0 60 60"
      fill="none"
      className="mt-[8px] min-w-[60px] min-h-[60px]"
    >
      <defs>
        <linearGradient
          id="postla-logo-grad"
          x1="6"
          y1="6"
          x2="54"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      <rect
        x="4"
        y="4"
        width="52"
        height="52"
        rx="15"
        fill="url(#postla-logo-grad)"
      />
      <rect
        x="4.75"
        y="4.75"
        width="50.5"
        height="50.5"
        rx="14.25"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <path
        d="M20 44V16H32.5C38.299 16 42.5 19.8056 42.5 25.2C42.5 30.5944 38.299 34.4 32.5 34.4H26.2V44H20ZM26.2 29.2H32.1C34.9719 29.2 36.7 27.62 36.7 25.2C36.7 22.78 34.9719 21.2 32.1 21.2H26.2V29.2Z"
        fill="white"
      />
      <path
        d="M36 37L46 44L39.5 34.5L36 37Z"
        fill="#CCFBF1"
      />
    </svg>
  );
};
