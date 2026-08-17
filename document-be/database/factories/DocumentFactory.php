<?php

namespace Database\Factories;

use App\Models\Document;
use App\Models\DocumentRequest;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Document>
 */
class DocumentFactory extends Factory
{
    protected $model = Document::class;

    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'request_id' => DocumentRequest::factory(),
            'name' => fake()->randomElement(['Payslip', 'Bank Statement', 'Driver Licence']),
            'category' => 'Identity',
            'description' => fake()->sentence(),
            'is_required' => true,
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf', 'jpg', 'png'],
            'max_size_mb' => 20,
            'position' => 0,
            'status' => Document::STATUS_REQUESTED,
        ];
    }
}
