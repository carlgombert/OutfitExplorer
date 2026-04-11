import { Link } from "react-router-dom";
import shirtIcon from "../assets/shirt.svg";
import cameraIcon from "../assets/camera.svg";
import buildIcon from "../assets/build.svg";
import githubIcon from "../assets/github.svg";
import logo from "../assets/logo.png";

type HomeProps = {
  isDemo?: boolean;
};

export default function Home({ isDemo = false }: HomeProps) {
  return (
    <div className="min-h-[100dvh] flex flex-col p-2 md:p-4 gap-2">
      <div className="xp-window flex-1 flex flex-col">
        <div className="xp-titlebar justify-between">
          <div className="flex items-center gap-1.5">
            <img src={logo} alt="" className="w-5 h-5" />
            <span>OutfitExplorer</span>
          </div>
        </div>

        <div className="flex flex-col md:flex-row flex-1">
          {/* Page content */}
          <div className="xp-body flex-1 overflow-y-auto max-h-[calc(100dvh-8rem)]">
            <div className="flex flex-col items-center gap-6">
              {/* Hero panel */}
              <div className="xp-card p-6 max-w-2xl w-full text-center">
                <h1 className="text-xl font-bold mb-2">
                  Your Digital Wardrobe
                </h1>
                <p className="text-xp-muted text-sm leading-relaxed mb-4">
                  Upload photos of your clothes, organize them in your closet,
                  and build outfits you love. For the best user experience, we
                  recommend using a computer.
                </p>
                {isDemo && (
                  <div className="mb-4 text-left border border-[#7f9db9] dark:border-[#3a3a5c] bg-gradient-to-r from-[#f7fbff] to-[#e7f1ff] dark:from-[#1a2030] dark:to-[#1e2840] rounded-sm shadow-[inset_0_1px_0_#fff] dark:shadow-none">
                    <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#b7cbe0] dark:border-[#3a3a5c] bg-xp-silver">
                      <p className="font-semibold text-xs text-[#123f78] dark:text-[#88bbee]">
                        Try Demo Account
                      </p>
                    </div>
                    <div className="p-3 text-[11px]">
                      <p className="text-xp-muted">
                        Email:{" "}
                        <span className="font-mono text-[#123f78] dark:text-[#88bbee]">
                          demo@example.com
                        </span>
                      </p>
                      <p className="text-xp-muted">
                        Password:{" "}
                        <span className="font-mono text-[#123f78] dark:text-[#88bbee]">outfit</span>
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 justify-center flex-wrap mb-4">
                  <Link
                    to={isDemo ? "/demo/login" : "/login"}
                    className="btn-xp-green"
                  >
                    Login
                  </Link>
                  <Link
                    to={isDemo ? "/demo/create-account" : "/create-account"}
                    className="btn-xp"
                  >
                    Create Account
                  </Link>
                </div>
                <div className="flex justify-center mb-4">
                  <Link to="/tutorial" className="btn-xp text-xs">
                    Feature Guide
                  </Link>
                </div>
                <a
                  href="https://github.com/carlgombert/WardrobeOrganizer"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-xp-muted hover:text-xp-blue hover:underline flex items-center justify-center gap-1"
                >
                  <img src={githubIcon} className="w-4 h-4" />
                  View Source on GitHub
                </a>
              </div>

              {/* Feature cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-3xl">
                {[
                  {
                    icon: cameraIcon,
                    title: "Upload Clothes",
                    desc: "Snap a photo or upload from your gallery to add items to your closet.",
                  },
                  {
                    icon: shirtIcon,
                    title: "Organize",
                    desc: "Browse your wardrobe by category and keep everything tidy.",
                  },
                  {
                    icon: buildIcon,
                    title: "Build Outfits",
                    desc: "Mix and match pieces to create and save your favorite outfits.",
                  },
                ].map((card) => (
                  <div key={card.title} className="xp-card p-4 text-center">
                    <div className="mb-2">
                      <img src={card.icon} alt="" className="w-8 h-8 mx-auto" />
                    </div>
                    <h3 className="font-bold text-sm mb-1">{card.title}</h3>
                    <p className="text-xs text-xp-muted">{card.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Mobile bottom nav bar ── */}
      <div className="md:hidden xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>OutfitExplorer &middot; {new Date().getFullYear()}</span>
      </div>

      {/* Desktop taskbar footer */}
      <div className="hidden md:flex xp-footer bg-gradient-to-r from-[#1f5dab] via-[#3280e0] to-[#1f5dab] text-white text-xs py-1.5 px-4 rounded-sm items-center justify-between">
        <span className="font-bold"></span>
        <span>OutfitExplorer &middot; {new Date().getFullYear()}</span>
      </div>
    </div>
  );
}
