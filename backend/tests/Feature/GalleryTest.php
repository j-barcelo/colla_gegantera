<?php

namespace Tests\Feature;

use App\Models\GalleryPhoto;
use App\Models\User;
use App\Support\PublicStorage;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GalleryTest extends TestCase {
    use RefreshDatabase;

    private const string GALLERY_URL = '/api/gallery';
    private const array JSON_HEADERS = ['Accept' => 'application/json'];

    protected function setUp(): void {
        parent::setUp();
        User::factory()->admin()->create();
    }

    public function test_unauthenticated_user_cannot_access_gallery_endpoints(): void {
        $this->getJson(self::GALLERY_URL)->assertUnauthorized();
        $this->get(self::GALLERY_URL, ['Accept' => 'text/html'])->assertUnauthorized();
        $this->postJson(self::GALLERY_URL)->assertUnauthorized();
    }

    public function test_lists_gallery_photos_newest_first_with_available_years(): void {
        $member = User::factory()->create();

        $older = GalleryPhoto::factory()->for($member, 'uploader')->create([
            'taken_at' => now()->setDate(2024, 10, 19),
        ]);
        $newer = GalleryPhoto::factory()->for($member, 'uploader')->create([
            'taken_at' => now()->setDate(2025, 5, 10),
        ]);

        Sanctum::actingAs($member);

        $response = $this->getJson(self::GALLERY_URL);

        $response->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $newer->id)
            ->assertJsonPath('data.0.thumbnail', $newer->image_path)
            ->assertJsonPath('data.1.id', $older->id)
            ->assertJsonPath('available_years', [2025, 2024]);
    }

    public function test_filters_gallery_photos_by_year_while_keeping_available_years(): void {
        $member = User::factory()->create();

        $photo2024 = GalleryPhoto::factory()->for($member, 'uploader')->create([
            'taken_at' => now()->setDate(2024, 10, 19),
        ]);
        GalleryPhoto::factory()->for($member, 'uploader')->create([
            'taken_at' => now()->setDate(2025, 3, 12),
        ]);

        Sanctum::actingAs($member);

        $response = $this->getJson(self::GALLERY_URL . '?year=2024');

        $response->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $photo2024->id)
            ->assertJsonPath('data.0.year', 2024)
            ->assertJsonPath('available_years', [2025, 2024]);
    }

    public function test_rejects_invalid_year_query_parameter(): void {
        $member = User::factory()->create();
        Sanctum::actingAs($member);

        $this->getJson(self::GALLERY_URL . '?year=not-a-year')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['year']);
    }

    public function test_authenticated_member_can_upload_gallery_photo_with_thumbnail(): void {
        Storage::fake('public');
        $member = User::factory()->create();
        Sanctum::actingAs($member);

        $file = UploadedFile::fake()->image('cercavila.webp', 1200, 900);
        $thumbnail = UploadedFile::fake()->image('cercavila-thumb.webp', 400, 300);

        $response = $this->post(
            self::GALLERY_URL,
            ['image' => $file, 'thumbnail' => $thumbnail],
            self::JSON_HEADERS,
        );

        $response->assertCreated()
            ->assertJsonPath('message', __('gallery.photo_uploaded'))
            ->assertJsonPath('data.uploader.id', $member->id);

        $imagePath = (string) $response->json('data.image');
        $thumbnailPath = (string) $response->json('data.thumbnail');
        $this->assertStringStartsWith('/storage/gallery/', $imagePath);
        $this->assertStringStartsWith('/storage/gallery/thumbnails/', $thumbnailPath);

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');
        $publicDisk->assertExists(Str::after($imagePath, PublicStorage::PREFIX));
        $publicDisk->assertExists(Str::after($thumbnailPath, PublicStorage::PREFIX));

        $this->assertDatabaseHas('gallery_photos', [
            'user_id' => $member->id,
            'image_path' => $imagePath,
            'thumbnail_path' => $thumbnailPath,
        ]);
    }

    public function test_rejects_invalid_or_oversized_gallery_upload(): void {
        Storage::fake('public');
        $member = User::factory()->create();
        Sanctum::actingAs($member);

        $this->postJson(self::GALLERY_URL, [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image']);

        $invalidFile = UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf');
        $this->post(self::GALLERY_URL, ['image' => $invalidFile], self::JSON_HEADERS)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image']);

        $oversizedFile = UploadedFile::fake()->image('huge.webp', 1600, 1200)->size(6000);
        $this->post(self::GALLERY_URL, ['image' => $oversizedFile], self::JSON_HEADERS)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image']);
    }

    public function test_unauthenticated_user_cannot_delete_gallery_photo(): void {
        $photo = GalleryPhoto::factory()->create();

        $this->deleteJson(self::GALLERY_URL . '/' . $photo->id)->assertUnauthorized();
    }

    public function test_uploader_can_delete_their_own_gallery_photo(): void {
        Storage::fake('public');
        $owner = User::factory()->create();
        $storedPath = UploadedFile::fake()->image('own.webp', 800, 600)->store('gallery', 'public');
        $storedThumbPath = UploadedFile::fake()->image('own-thumb.webp', 400, 300)->store('gallery/thumbnails', 'public');

        $photo = GalleryPhoto::factory()->for($owner, 'uploader')->create([
            'image_path' => PublicStorage::PREFIX . $storedPath,
            'thumbnail_path' => PublicStorage::PREFIX . $storedThumbPath,
        ]);

        Sanctum::actingAs($owner);

        $this->deleteJson(self::GALLERY_URL . '/' . $photo->id)
            ->assertOk()
            ->assertJsonPath('message', __('gallery.photo_deleted'));

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');
        $publicDisk->assertMissing($storedPath);
        $publicDisk->assertMissing($storedThumbPath);
        $this->assertDatabaseMissing('gallery_photos', ['id' => $photo->id]);
    }

    public function test_non_admin_member_cannot_delete_another_members_gallery_photo(): void {
        Storage::fake('public');
        $owner = User::factory()->create();
        $otherMember = User::factory()->create();
        $storedPath = UploadedFile::fake()->image('others.webp', 800, 600)->store('gallery', 'public');

        $photo = GalleryPhoto::factory()->for($owner, 'uploader')->create([
            'image_path' => PublicStorage::PREFIX . $storedPath,
        ]);

        Sanctum::actingAs($otherMember);

        $this->deleteJson(self::GALLERY_URL . '/' . $photo->id)->assertForbidden();

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');
        $publicDisk->assertExists($storedPath);
        $this->assertDatabaseHas('gallery_photos', ['id' => $photo->id]);
    }

    public function test_admin_can_delete_any_gallery_photo(): void {
        Storage::fake('public');
        $owner = User::factory()->create();
        $admin = User::factory()->admin()->create();
        $storedPath = UploadedFile::fake()->image('admin-del.webp', 800, 600)->store('gallery', 'public');

        $photo = GalleryPhoto::factory()->for($owner, 'uploader')->create([
            'image_path' => PublicStorage::PREFIX . $storedPath,
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson(self::GALLERY_URL . '/' . $photo->id)
            ->assertOk()
            ->assertJsonPath('message', __('gallery.photo_deleted'));

        /** @var FilesystemAdapter $publicDisk */
        $publicDisk = Storage::disk('public');
        $publicDisk->assertMissing($storedPath);
        $this->assertDatabaseMissing('gallery_photos', ['id' => $photo->id]);
    }
}
