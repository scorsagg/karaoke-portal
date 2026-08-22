#!/usr/bin/env python3
"""
Download YouTube videos and upload to Firebase Storage
Usage: python download_video.py <video_url> <uid> <email> <output_dir>
"""

import sys
import json
import os
from pathlib import Path
from yt_dlp import YoutubeDL

def download_video(video_url, uid, email, output_dir):
    """Download video from YouTube"""
    try:
        # Create output directory if it doesn't exist
        Path(output_dir).mkdir(parents=True, exist_ok=True)
        
        # Configure yt-dlp - quiet mode to suppress logs
        ydl_opts = {
            'format': 'best[ext=mp4]/best',
            'outtmpl': os.path.join(output_dir, '%(title)s.%(ext)s'),
            'quiet': True,
            'no_warnings': True,
            'socket_timeout': 30,
            'http_headers': {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        }
        
        with YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(video_url, download=True)
            filename = ydl.prepare_filename(info)
            
            # Output ONLY JSON to stdout
            result = {
                'success': True,
                'filename': os.path.basename(filename),
                'filepath': filename,
                'title': info.get('title', 'Unknown'),
                'duration': info.get('duration', 0),
                'url': video_url
            }
            print(json.dumps(result))
            
    except Exception as e:
        # Output error as JSON to stdout
        result = {
            'success': False,
            'error': str(e)
        }
        print(json.dumps(result))
        sys.exit(1)

if __name__ == '__main__':
    if len(sys.argv) != 5:
        result = {
            'success': False,
            'error': 'Usage: download_video.py <url> <uid> <email> <output_dir>'
        }
        print(json.dumps(result))
        sys.exit(1)
    
    video_url = sys.argv[1]
    uid = sys.argv[2]
    email = sys.argv[3]
    output_dir = sys.argv[4]
    
    download_video(video_url, uid, email, output_dir)
