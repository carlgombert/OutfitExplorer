import UploadModal from "../popups/UploadModal.jsx";

export default function PhotoGrid({ items }) {
    return (
        <div className="m-4 mb-20">
            <div className="grid grid-auto-fit gap-2">
                <div key={0} className="bg-base-300 flex items-center justify-center">
                    <UploadModal/>
                </div>
                {items.map((item, index) => (
                    <div key={index+1} className="bg-base-300 flex items-center justify-center">
                        {item}
                    </div>
                ))}
            </div>
        </div>
    );

}