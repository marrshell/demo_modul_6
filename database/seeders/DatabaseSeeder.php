<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        User::firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Test User',
                'password' => 'password',
            ]
        );

        // TODO 3: Buat akun creator melalui seeder, bukan dari endpoint register.
        $creator = User::firstOrCreate(
            ['email' => 'creator@example.com'],
            [
                'name' => 'FlipPlay Creator',
                'password' => 'password',
            ]
        );
        $creator->forceFill(['role' => 'creator'])->save();
    }
}
