import React from 'react';

export const LogoTextComponent = () => {
  return (
    <svg
      width="124"
      height="33"
      viewBox="0 0 124 33"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="postla-logotext-grad"
          x1="2"
          y1="2"
          x2="30"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#14B8A6" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="2.5"
        width="28"
        height="28"
        rx="8"
        fill="url(#postla-logotext-grad)"
      />
      <path
        d="M9.8 23.5V9.5H16.3C19.2 9.5 21.3 11.4 21.3 14.1C21.3 16.8 19.2 18.7 16.3 18.7H13.1V23.5H9.8ZM13.1 16H16C17.4 16 18.3 15.2 18.3 14.1C18.3 13 17.4 12.2 16 12.2H13.1V16Z"
        fill="white"
      />
      <path
        d="M18 20L23.2 23.5L19.8 18.7L18 20Z"
        fill="#CCFBF1"
      />
      <text
        x="38"
        y="23.5"
        fill="currentColor"
        fontFamily="'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        fontSize="21"
        fontWeight="800"
        letterSpacing="-0.03em"
      >
        Postla
      </text>
    </svg>
  );
};
