// lib/songService.ts
import { collection, getDocs } from "firebase/firestore";
import { ref, getDownloadURL } from "firebase/storage";
import { db, storage } from "@/lib/firebase";

// 1. Function to get the list of "Index Cards" from Firestore
export const fetchSongs = async () => {
    try {
        const querySnapshot = await getDocs(collection(db, "songs"));
        return querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
    } catch (error) {
        console.error("Error fetching song list:", error);
        return [];
    }
};

// 2. Function to get the actual playable URL from Storage
export const getSongUrl = async (storagePath: string) => {
    try {
        const songRef = ref(storage, storagePath);
        return await getDownloadURL(songRef);
    } catch (error) {
        console.error("Error getting download URL:", error);
        return null;
    }
};