<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use App\Services\JwtTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AuthAndCreatorStudioTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_login_me_and_logout_revoke_the_jwt(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Regular User',
            'email' => 'user@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'creator',
        ])
            ->assertCreated()
            ->assertJsonPath('user.role', 'user');

        $this->postJson('/api/auth/login', [
            'email' => 'user@example.com',
            'password' => 'wrong-password',
        ])->assertUnauthorized();

        $login = $this->postJson('/api/auth/login', [
            'email' => 'user@example.com',
            'password' => 'password123',
        ])->assertOk()->assertJsonPath('user.role', 'user');

        $token = $login->json('token.access_token');

        $this->withToken($token)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'user@example.com');

        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_creator_account_is_granted_by_the_seeder(): void
    {
        $this->seed();

        $this->assertDatabaseHas('users', [
            'email' => 'creator@example.com',
            'role' => 'creator',
        ]);
    }

    public function test_protected_routes_require_authentication_and_creator_role(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->postJson('/api/media', [])->assertUnauthorized();
        $this->getJson('/api/creator/media')->assertUnauthorized();

        $this->call('POST', '/api/auth/logout')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated.');
        $this->withToken('invalid-token')->call('POST', '/api/auth/logout')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated.');

        $user = User::factory()->create();
        $userToken = app(JwtTokenService::class)->issue($user)['access_token'];

        $this->withToken($userToken)->postJson('/api/media', [
            'title' => 'Forbidden Content',
            'type' => 'Anime',
            'genre' => 'Adventure',
        ])->assertForbidden();
        $this->withToken($userToken)->getJson('/api/creator/media')->assertForbidden();

        $creator = User::factory()->create();
        $creator->forceFill(['role' => 'creator'])->save();
        $creatorToken = app(JwtTokenService::class)->issue($creator)['access_token'];

        $this->withToken($creatorToken)->postJson('/api/creator/media', [
            'title' => 'Creator Content',
            'type' => 'Anime',
            'genre' => 'Adventure',
        ])->assertCreated();
    }

    public function test_module_four_media_write_routes_remain_creator_protected(): void
    {
        $creator = User::factory()->create();
        $creator->forceFill(['role' => 'creator'])->save();
        $token = app(JwtTokenService::class)->issue($creator)['access_token'];

        $response = $this->withToken($token)->postJson('/api/media', [
            'title' => 'Legacy Media Route',
            'type' => 'Anime',
            'genre' => 'Adventure',
        ])->assertCreated();

        $mediaId = $response->json('data.id');

        $this->withToken($token)->patchJson("/api/media/{$mediaId}", [
            'genre' => 'Fantasy',
        ])->assertOk()->assertJsonPath('data.genre', 'Fantasy');

        $this->withToken($token)->deleteJson("/api/media/{$mediaId}")->assertOk();
    }

    public function test_thumbnail_upload_is_publicly_linked_and_invalid_uploads_are_rejected(): void
    {
        Storage::fake('public');
        $creator = User::factory()->create();
        $creator->forceFill(['role' => 'creator'])->save();
        $token = app(JwtTokenService::class)->issue($creator)['access_token'];

        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=');
        $response = $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Thumbnail Content',
            'type' => 'Anime',
            'genre' => 'Adventure',
            'thumbnail' => UploadedFile::fake()->createWithContent('cover.png', $png),
        ], ['Accept' => 'application/json']);

        $response->assertCreated();
        $path = Media::where('title', 'Thumbnail Content')->value('thumbnail_path');
        $this->assertNotNull($path);
        Storage::disk('public')->assertExists($path);
        $this->assertStringContainsString('/storage/media-thumbnails/', $response->json('data.thumbnail_url'));

        $this->withToken($token)->postJson('/api/creator/media', [
            'title' => 'Invalid Thumbnail',
            'type' => 'Anime',
            'genre' => 'Adventure',
            'thumbnail' => UploadedFile::fake()->create('payload.txt', 10, 'text/plain'),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['thumbnail']);

        $oversizedImage = UploadedFile::fake()->createWithContent(
            'oversized.png',
            $png . str_repeat('x', 2 * 1024 * 1024)
        );

        $this->withToken($token)->post('/api/creator/media', [
            'title' => 'Oversized Thumbnail',
            'type' => 'Anime',
            'genre' => 'Adventure',
            'thumbnail' => $oversizedImage,
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['thumbnail']);
    }

    public function test_users_cannot_access_another_users_collection(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $media = Media::create([
            'title' => 'Collection Privacy',
            'type' => 'Movie',
            'genre' => 'Drama',
        ]);
        $token = app(JwtTokenService::class)->issue($owner)['access_token'];

        $this->withToken($token)->getJson("/api/users/{$otherUser->id}/media")->assertForbidden();
        $this->withToken($token)->postJson("/api/users/{$otherUser->id}/media/{$media->id}")->assertForbidden();
    }
}
