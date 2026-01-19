export function useFileUpload() {
    return async (filename: string, file: File) => {
        const bucketName = import.meta.env.VITE_CREATIVE_UPLOADS_BUCKET_NAME;

        if (!bucketName) {
            console.error("VITE_CREATIVE_UPLOADS_BUCKET_NAME is not set");
            throw new Error("Bucket name is not configured");
        }

        console.log("Uploading file", filename, bucketName);
        const encodedFilename = encodeURIComponent(filename);
        const encodedContentType = encodeURIComponent(file.type);
        console.log("encodedContentType", encodedContentType);
        const result = await fetch(
            `http://127.0.0.1:8000/signed-url?blob_name=${encodedFilename}&bucket_name=${encodeURIComponent(
                bucketName
            )}&content_type=${encodedContentType}`,
            {
                method: "GET",
            }
        );

        if (!result.ok) {
            const errorText = await result.text();
            console.error("Failed to get signed URL:", errorText);
            throw new Error(
                `Failed to get signed URL: ${result.status} ${errorText}`
            );
        }

        const { signed_url } = await result.json();

        if (!signed_url) {
            throw new Error("Signed URL not provided in response");
        }

        // For PUT uploads to GCS, we send the raw file content (not FormData)
        // The Content-Type header must match EXACTLY what was specified when generating the signed URL
        //
        // ISSUE: The backend is hardcoding "multipart/form-data" which is incorrect for PUT uploads.
        // The signature includes Content-Type in the canonical request, so it must match exactly.
        //
        // WORKAROUND: Match "multipart/form-data" to work with current backend
        // PROPER FIX: Update backend to:
        //   1. Accept content_type parameter: /signed-url?blob_name=...&bucket_name=...&content_type=...
        //   2. Use that content_type when generating the signed URL instead of hardcoding "multipart/form-data"
        //   3. Then we can use: const contentType = file.type || "application/octet-stream"

        try {
            // Temporarily match the backend's hardcoded content type to fix signature mismatch
            // TODO: Update backend to accept and use the file's actual content type

            const upload = await fetch(signed_url, {
                method: "PUT",
                body: file,
                headers: {
                    "Content-Type": file.type,
                },
            });

            if (!upload.ok) {
                const errorText = await upload.text();
                console.error("Upload failed:", upload.status, errorText);
                throw new Error(`Upload failed: ${upload.status} ${errorText}`);
            }

            // The signed_url already contains the full path to the file in GCS
            // Remove the query parameters to get the public URL
            const fileUrl = signed_url.split("?")[0];
            return fileUrl;
        } catch (error) {
            console.error("Error uploading file", error);
            throw error;
        }
    };
}
