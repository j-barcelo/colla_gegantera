<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PublicStorage {
    public const string PREFIX = '/storage/';

    /**
     * Store an uploaded file on the public disk and return its public URL path.
     */
    public static function store(UploadedFile $file, string $directory): string {
        return self::PREFIX . $file->store($directory, 'public');
    }

    /**
     * Store raw string content on the public disk with a generated filename and return its public URL path.
     */
    public static function storeContent(string $content, string $directory, string $extension): string {
        $cleanDirectory = trim($directory, '/');
        $cleanExtension = ltrim(strtolower($extension), '.');
        $relativePath = "{$cleanDirectory}/" . Str::random(40) . ".{$cleanExtension}";

        Storage::disk('public')->put($relativePath, $content);

        return self::PREFIX . $relativePath;
    }

    /**
     * Delete a file from the public disk when the given path belongs to public storage.
     */
    public static function delete(?string $path): void {
        if ($path !== null && str_starts_with($path, self::PREFIX)) {
            Storage::disk('public')->delete(Str::after($path, self::PREFIX));
        }
    }
}
