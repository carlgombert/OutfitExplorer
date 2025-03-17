import UploadModal from "../popups/UploadModal.jsx";

export default function PhotoGrid({ items }) {
    return (
        <div className="m-4">
            <div className="grid grid-auto-fit gap-1">
                <div key={0} className="bg-base-300 h-32 w-32 flex items-center justify-center">
                    <UploadModal/>
                </div>
                {items.map((item, index) => (
                    <div key={index+1} className="bg-base-300 h-32 w-32 flex items-center justify-center">
                        {item}
                    </div>
                ))}
            </div>
        </div>
    );

}