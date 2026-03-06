export default function UploadPage() {
    /*use this when photo is uploading: <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}>
                    <progress className="progress w-56"></progress>
                </div>*/
    return (
        <div>
            <fieldset className="fieldset">
                <legend className="fieldset-legend">Pick a file</legend>
                <input type="file" className="file-input"/>
                <label className="fieldset-label">Max size 2MB</label>
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}>
                    <button className="btn">Upload</button>
                </div>
            </fieldset>
        </div>
    );

}
