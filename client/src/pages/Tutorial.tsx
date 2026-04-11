import { Link } from "react-router-dom";
import closetIcon from "../assets/closet.svg";
import hangerIcon from "../assets/hanger.svg";
import calendarIcon from "../assets/calender.svg";
import networkIcon from "../assets/network.svg";
import storeIcon from "../assets/store.svg";
import friendsIcon from "../assets/friends.svg";
import messageIcon from "../assets/message.svg";
import alertIcon from "../assets/alert.svg";
import profileIcon from "../assets/profile.svg";
import settingsIcon from "../assets/settings.svg";
import cameraIcon from "../assets/camera.svg";
import mlIcon from "../assets/ML.svg";
import helpIcon from "../assets/help.svg";

interface FeatureItem {
  text: string;
}

interface TutorialSection {
  icon: string;
  title: string;
  route: string;
  description: string;
  features: FeatureItem[];
}

const sections: TutorialSection[] = [
  {
    icon: closetIcon,
    title: "My Closet",
    route: "/closet",
    description:
      "Your closet is the foundation of the app. Every piece of clothing you own lives here, organized and ready to be built into outfits.",
    features: [
      {
        text: 'Click "+ Add Item" to upload a photo of a clothing item. After choosing a file, you can crop it to a clean square before saving.',
      },
      {
        text: "When you upload a photo, the built-in ML model automatically suggests a category (Tops, Bottoms, Shoes, or Accessories) based on the image.",
      },
      {
        text: 'Use "Batch Upload" to add up to 20 items in a single session — ideal for building your closet quickly. Each photo is auto-cropped and auto-categorized.',
      },
      {
        text: "Use the search bar to find items by name, and the category filter tabs to narrow results to a specific type.",
      },
      {
        text: 'Click any item thumbnail to open its detail page. Click "Edit" to rename it, change its category, replace or re-crop its photo, or link it to one of your saved stores using the "Purchased From" dropdown.',
      },
      {
        text: 'The "Purchased From" dropdown in the item edit form lists every store you have personally rated. Selecting one records where you bought that piece. The item then appears on the store\'s detail page under "Your Items from [Store]", making it easy to track your wardrobe\'s origins.',
      },
      {
        text: "Hover over an item card and click the red button to delete an item from your closet. This also removes it from any outfits it belongs to.",
      },
    ],
  },
  {
    icon: hangerIcon,
    title: "Outfits",
    route: "/outfits",
    description:
      "Build named outfits by combining items from your closet. Outfits can be kept private as drafts or published to share with friends.",
    features: [
      {
        text: 'Click "+ New Outfit" to enter the outfit builder. Browse your closet items and click each one to add it to your selection.',
      },
      {
        text: 'Use "Magic Suggestion" in the builder for an ML-powered combination. The model picks items based on complementary colors. Selecting an item before clicking Magic Suggestion uses that item as the starting seed.',
      },
      {
        text: '"Save as Draft" keeps the outfit private. Only you can see it, and it will not appear in your friends\' feed.',
      },
      {
        text: '"Publish Outfit" makes it visible to all your friends in the social feed, where they can like and comment on it.',
      },
      {
        text: "A draft outfit shows a Publish button on its card in your outfit list, so you can promote it to public at any time.",
      },
      {
        text: "Click any outfit card to open its detail page, where you can view all included items, see social activity, and schedule it to the calendar.",
      },
    ],
  },
  {
    icon: calendarIcon,
    title: "Outfit Calendar",
    route: "/calendar",
    description:
      "Plan your wardrobe in advance by scheduling outfits to specific calendar dates. Browse your plans by month to see what you have lined up.",
    features: [
      {
        text: 'Click "+ Add Plan", pick a date, and then select an outfit from your collection to schedule it.',
      },
      {
        text: "Use the left and right arrows to navigate between months. The calendar shows only the plans for the currently displayed month.",
      },
      {
        text: 'Click "Today" to jump back to the current month immediately.',
      },
      {
        text: "Hover a planned outfit card and click the red button to remove that plan without deleting the outfit itself.",
      },
      {
        text: "Click a scheduled outfit to navigate directly to its full detail view.",
      },
    ],
  },
  {
    icon: networkIcon,
    title: "Social Feed",
    route: "/feed",
    description:
      "The feed shows every outfit your friends have published, in reverse-chronological order. Engage with their posts through likes, comments, and GIF reactions.",
    features: [
      {
        text: "Scroll through the feed to see outfit posts from everyone you follow. Each post shows the outfit grid, the owner, and the date posted.",
      },
      {
        text: "Click the like button below a post to react to it. The total like count updates in real time.",
      },
      {
        text: "Add a comment using the text box below any post. Press Enter or click the send button to post it.",
      },
      {
        text: "Click the GIF button in the comment box to open the built-in GIF picker and attach an animated GIF to your comment.",
      },
      {
        text: "Type @username in a comment to mention a friend. They will receive a notification, and the mention becomes a clickable link to their profile.",
      },
      {
        text: "Reply to any comment to create a threaded conversation. Replies are nested under the parent comment.",
      },
      {
        text: "Click a username or avatar anywhere in the feed to visit that user's profile.",
      },
    ],
  },
  {
    icon: storeIcon,
    title: "Store Map",
    route: "/stores",
    description:
      "Discover and review clothing stores on an interactive map. Log your favourite shops, rate them, and see where your friends have been.",
    features: [
      {
        text: "The map is powered by OpenStreetMap and shows pins for every store that has been added by you or your friends.",
      },
      {
        text: "Use the search box at the top of the page to look up a store by name or address. Select a result to add it to the map with your rating.",
      },
      {
        text: "When rating a store, assign 1 to 5 stars and choose one or more tags such as Thrift, Boutique, Department Store, or Outlet.",
      },
      {
        text: "Your own store pins appear in blue; ratings from friends appear in green, making it easy to spot shared favourites.",
      },
      {
        text: "Click any map pin or list entry to open the store's detail page, where you can see all ratings and read reviews left by friends.",
      },
      {
        text: "Filter the store list by tag or sort by distance to your current location to find the most relevant shops quickly.",
      },
      {
        text: 'On a store\'s detail page, click "+ Associate Item" to open a picker that lets you link any closet item to that store. This marks the item as purchased from there.',
      },
      {
        text: 'Once items are associated, the store detail page shows a "Your Items from [Store]" grid. Click any item in that grid to go straight to its detail page.',
      },
      {
        text: 'You can also link an item to a store from the other direction: open an item\'s detail page, click "Edit", and choose a store from the "Purchased From" dropdown. Both paths achieve the same result.',
      },
      {
        text: "An item linked to a store displays a clickable store name on its detail page, so you can jump from the item directly to the store it came from.",
      },
    ],
  },
  {
    icon: friendsIcon,
    title: "Friends and Invites",
    route: "/add-friends",
    description:
      "Build your network by adding friends directly or sharing a personal invite link. Friends can see your published outfits and you can see theirs.",
    features: [
      {
        text: "Go to Add Friends and type a username to search for someone already on the platform. Click \"Add\" to send them a friend request.",
      },
      {
        text: "The recipient sees the request in their Notifications. They can accept or decline it from there.",
      },
      {
        text: 'Visit your own profile and click "Copy Invite Link" to get a unique URL you can share with anyone. Opening the link takes them straight to a sign-up page that pre-fills your username as the referrer.',
      },
      {
        text: "Users with private profiles must accept your friend request before you can see their published outfits.",
      },
      {
        text: "Go to Friends to see your full friends list, visit a friend's profile, or remove a friendship.",
      },
    ],
  },
  {
    icon: messageIcon,
    title: "Messages",
    route: "/messages",
    description:
      "Send direct messages to your friends. Conversations update in real time so you never need to refresh.",
    features: [
      {
        text: "Open Messages to see all your conversations. Unread conversations are highlighted and show an unread count badge.",
      },
      {
        text: "Click any conversation to open the chat. Type in the input at the bottom and press Enter or the send button to send a message.",
      },
      {
        text: "New messages appear instantly through a live WebSocket connection — no page reload required.",
      },
      {
        text: "The unread message counter in the sidebar and mobile navigation bar updates automatically so you always know when someone has written to you.",
      },
      {
        text: "Starting a conversation with a friend who has no prior messages is supported — all your friends appear in the conversation list even if no messages have been exchanged yet.",
      },
    ],
  },
  {
    icon: alertIcon,
    title: "Notifications",
    route: "/notifications",
    description:
      "Stay informed about activity on your account. Notifications are collected in one place and display a badge count when there is something new.",
    features: [
      {
        text: "You are notified when someone likes one of your published outfits.",
      },
      {
        text: "You are notified when someone comments on your outfit or replies to your comment.",
      },
      {
        text: "You are notified when you receive a friend request and when someone accepts your request.",
      },
      {
        text: "You are notified when someone mentions you with @username in a comment.",
      },
      {
        text: 'Click "Mark all as read" on the Notifications page to clear the badge counter.',
      },
    ],
  },
  {
    icon: profileIcon,
    title: "Profile",
    route: "/edit_profile",
    description:
      "Your profile is how other users see you. Customize your avatar and bio, control your privacy, and share your invite link from one place.",
    features: [
      {
        text: "Go to Edit Profile to upload a new avatar photo, update your display name, and write a short bio.",
      },
      {
        text: "Enable the private account toggle to require new followers to send a friend request before they can see your outfits.",
      },
      {
        text: "Your published outfits appear on your profile page where friends can browse them directly.",
      },
      {
        text: 'Click "Copy Invite Link" on your profile to get a shareable URL for bringing new users to the app.',
      },
    ],
  },
  {
    icon: settingsIcon,
    title: "Settings and Theme",
    route: "/edit_profile",
    description:
      "Adjust app-wide preferences from the settings page. All settings are saved to your account and persist across devices.",
    features: [
      {
        text: "Toggle between the default Windows XP Luna light theme and the dark theme. Dark mode applies across all pages and components.",
      },
      {
        text: "Enable or disable in-app hint banners. Hints appear on feature pages to guide you through the controls, and can be individually dismissed or turned off entirely.",
      },
      {
        text: "Enable push notifications to receive alerts on your device even when the app is not open. Permission is requested the first time you enable this.",
      },
      {
        text: "The app can be installed as a Progressive Web App (PWA). On iOS, open Safari, tap Share, and tap \"Add to Home Screen\". On Android, use the browser install prompt for the best experience.",
      },
    ],
  },
];

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5 shrink-0 mt-0.5 fill-current text-xp-green"
      aria-hidden="true"
    >
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
  );
}

export default function Tutorial() {
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">Feature Guide</h1>
        <Link to="/help" className="btn-xp text-xs flex items-center gap-1.5">
          <img src={helpIcon} alt="" className="w-3.5 h-3.5" />
          Help &amp; Support
        </Link>
      </div>

      {/* Intro card */}
      <div className="xp-card p-4 space-y-2">
        <div className="flex items-center gap-2">
          <img src={cameraIcon} alt="" className="w-5 h-5" />
          <h2 className="text-sm font-bold">Welcome to OutfitExplorer</h2>
        </div>
        <p className="text-sm text-xp-muted leading-relaxed">
          OutfitExplorer is a full digital wardrobe. Below is an in-depth guide
          to every feature — what it does, how to use it, and the use cases it
          unlocks. Click any section's button to navigate directly to that
          feature.
        </p>
        <div className="flex items-center gap-2 pt-1">
          <img src={mlIcon} alt="" className="w-4 h-4" />
          <p className="text-xs text-xp-muted">
            Features marked with an ML indicator use on-device machine learning
            — no data is sent to an external model.
          </p>
        </div>
      </div>

      {/* Feature sections */}
      {sections.map((section) => (
        <div key={section.title} className="xp-card p-4 space-y-3">
          {/* Section header */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <img src={section.icon} alt="" className="w-5 h-5" />
              <h2 className="font-bold text-sm">{section.title}</h2>
            </div>
            <Link
              to={section.route}
              className="btn-xp text-xs !py-1 !px-3"
            >
              Open
            </Link>
          </div>

          {/* Divider */}
          <div className="border-t border-[#aca899]" />

          {/* Description */}
          <p className="text-sm text-xp-muted leading-relaxed">
            {section.description}
          </p>

          {/* Feature list */}
          <ul className="space-y-2">
            {section.features.map((feature, index) => (
              <li key={index} className="flex items-start gap-2">
                <CheckIcon />
                <span className="text-xs text-xp-muted leading-snug">
                  {feature.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {/* Bottom links */}
      <div className="xp-card p-4 space-y-2">
        <h3 className="text-xs font-bold uppercase text-xp-muted">
          Need more help?
        </h3>
        <p className="text-xs text-xp-muted">
          If something is not covered here or you encounter a bug, submit an
          issue ticket on the Help page. Our team reviews every submission.
        </p>
        <Link to="/help" className="btn-xp-green text-xs inline-flex">
          Go to Help &amp; Support
        </Link>
      </div>
    </div>
  );
}
