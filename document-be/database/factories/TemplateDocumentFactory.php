<?php

namespace Database\Factories;

use App\Models\Template;
use App\Models\TemplateDocument;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<TemplateDocument>
 */
class TemplateDocumentFactory extends Factory
{
    protected $model = TemplateDocument::class;

    public function definition(): array
    {
        return [
            'uuid' => (string) Str::uuid(),
            'template_id' => Template::factory(),
            'name' => fake()->randomElement(['Payslip', 'Bank Statement', 'Driver Licence', 'Passport']),
            'category' => 'Identity',
            'description' => fake()->sentence(),
            'is_required' => true,
            'applies_to_primary' => true,
            'applies_to_secondary' => false,
            'accepted_formats' => ['pdf', 'jpg', 'png'],
            'max_size_mb' => 20,
            'position' => 0,
        ];
    }
}
