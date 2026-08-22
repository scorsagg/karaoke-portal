import firebase_admin
from firebase_admin import credentials, firestore, storage
import mimetypes
from datetime import timedelta

# 1. Setup
try:
    cred = credentials.ApplicationDefault()
    firebase_admin.initialize_app(cred, {
        'storageBucket': 'karaoke-portal-79edb.firebasestorage.app',
        'projectId': 'karaoke-portal-79edb',
    })
    print("✅ Authenticated.")
except Exception as e:
    print(f"❌ Auth Error: {e}")
    exit()

db = firestore.client()
bucket = storage.bucket()

def sync_songs():
    print("🔍 Scanning Storage and generating URLs...")
    blobs = bucket.list_blobs()
    
    count = 0
    for blob in blobs:
        if blob.name.endswith('/'): continue
        
        # 1. Generate the Public URL
        # Note: make_public() makes the file accessible to anyone with the link
        blob.make_public()
        public_url = blob.public_url

        # 2. Clean ID and Parse Metadata
        doc_id = blob.name.replace(".", "_").replace(" ", "_")
        filename = blob.name.split('.')[0]
        
        if " - " in filename:
            artist, title = [x.strip().replace("_", " ") for x in filename.split(" - ", 1)]
        else:
            artist = "Unknown Artist"
            title = filename.replace("_", " ")

        # 3. Update Firestore
        song_ref = db.collection("songs").document(doc_id)
        
        print(f"🔗 Syncing {title} with URL...")
        
        song_ref.set({
            "title": title,
            "artist": artist,
            "url": public_url,  # ✅ This automatically fills the missing URL field!
            "storagePath": blob.name,
            "updatedAt": firestore.SERVER_TIMESTAMP,
        }, merge=True) # ✅ Keeps other manual fields safe
        
        count += 1
    
    print(f"✅ Success! {count} tracks are now live with automated URLs.")

if __name__ == "__main__":
    sync_songs()