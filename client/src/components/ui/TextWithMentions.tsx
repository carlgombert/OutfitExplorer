import { Link } from "react-router-dom";
import React from "react";

interface Props {
  text: string;
  className?: string;
  linkClassName?: string;
}

export default function TextWithMentions({ text, className = "", linkClassName = "font-semibold text-xp-blue hover:underline" }: Props) {
  if (!text) return null;

  // Split by @mention pattern
  // Matches @ followed by word characters (alphanumeric+underscore)
  const parts = text.split(/(@[\w.-]+)/g);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.startsWith("@") && part.length > 1) {
          const username = part.slice(1);
          return (
            <Link
              key={index}
              to={`/user/${username}`}
              className={linkClassName}
              onClick={(e) => e.stopPropagation()}
            >
              {part}
            </Link>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </span>
  );
}
