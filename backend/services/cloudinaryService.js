import { v2 as cloudinary } from 'cloudinary'
import { config } from '../config.js'

cloudinary.config({
  cloud_name: config.cloudName,
  api_key: config.cloudApiKey,
  api_secret: config.cloudApiSecret,
  secure: true,
})

export function uploadImage(buffer, publicId) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: config.cloudFolder || undefined,
        public_id: publicId,
        resource_type: 'image',
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    )
    stream.end(buffer)
  })
}

export function uploadAsset(buffer, publicId, resourceType = 'image') {
  const options =
    resourceType === 'video'
      ? {
          folder: config.cloudFolder || undefined,
          public_id: publicId,
          resource_type: 'video',
        }
      : {
          folder: config.cloudFolder || undefined,
          public_id: publicId,
          resource_type: 'image',
        }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => (error ? reject(error) : resolve(result)),
    )
    stream.end(buffer)
  })
}

export function deleteImage(publicId) {
  return cloudinary.uploader.destroy(publicId)
}
