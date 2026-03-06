import { Link } from 'react-router-dom'
import shirtIcon from '../assets/shirt.svg'
import cameraIcon from "../assets/camera.svg"
import buildIcon from "../assets/build.svg"

export default function Home() {
  return (
    <div className="flex flex-col items-center text-center gap-10 pt-12">
      {/* Hero */}
      <div className="glass p-10 max-w-2xl w-full">
        <h1 className="text-4xl font-extrabold mb-3 text-aero-deep">
          Your Digital Wardrobe
        </h1>
        <p className="text-aero-muted text-lg leading-relaxed mb-6">
          Upload photos of your clothes, organize them in your closet, and build
          outfits you love.
        </p>
        <div className="flex gap-4 justify-center flex-wrap">
          <Link to="/closet" className="btn-aero">
            Open Closet
          </Link>
          <Link to="/outfits" className="btn-aero">
            Build an Outfit
          </Link>
        </div>
      </div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 w-full max-w-3xl">
        {[
          {
            icon: cameraIcon,
            title: 'Upload Clothes',
            desc: 'Snap a photo or upload from your gallery to add items to your closet.',
          },
          {
            icon: shirtIcon,
            title: 'Organize',
            desc: 'Browse your wardrobe by category and keep everything tidy.',
          },
          {
            icon: buildIcon,
            title: 'Build Outfits',
            desc: 'Mix and match pieces to create and save your favorite outfits.',
          },
        ].map((card) => (
          <div key={card.title} className="glass-light p-6 text-center">
            <div className="mb-3">
              <img src={card.icon} alt="" className="w-10 h-10 mx-auto" />
            </div>
            <h3 className="font-bold text-lg mb-1">{card.title}</h3>
            <p className="text-sm text-aero-muted">{card.desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
