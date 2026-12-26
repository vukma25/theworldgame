import { Fragment, useRef } from "react"
import { IconButton } from "@mui/material"
import { checkFile } from "../../lib/checkFile"
import { IMAGE_TYPES } from "../../lib/userInput"

export default function FileInput({ children, sx, name, loading, uploadAction, onError }) {
    const fileRef = useRef(null)
    const btnRef = useRef(null)

    function fakeFileInput() {
        if (!fileRef.current) return
        fileRef.current.click()
    }

    async function chooseImage(e) {
        const input = e.target
        const file = input.files[0]
        if (!file) return

        const error = await checkFile(file, { imagesOnly: true })
        if (error) onError?.(error)
        else btnRef.current?.click()
        // Để chọn lại đúng file đó vẫn kích hoạt onChange.
        input.value = ""
    }

    return (
        <Fragment>
            <IconButton
                sx={{ ...sx }}
                onClick={fakeFileInput}
                disabled={loading}
            >
                {children}
            </IconButton>
            <form
                style={{
                    position: "absolute",
                    visibility: "hidden",
                    overflow: "hidden",

                }}
                encType="multipart/form-data"
                onSubmit={uploadAction}
            >
                <input
                    type="file"
                    name={name}
                    ref={fileRef}
                    accept={IMAGE_TYPES.join(",")}
                    onChange={chooseImage}
                />
                <button type='submit' ref={btnRef}></button>
            </form>
        </Fragment>
    )
}
