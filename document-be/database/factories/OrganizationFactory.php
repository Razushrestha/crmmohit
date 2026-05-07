<?php

namespace Database\Factories;

use App\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Organization>
 */
class OrganizationFactory extends Factory
{
    protected $model = Organization::class;

    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'uuid' => (string) Str::uuid(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(5)),
            'timezone' => 'UTC',
            'retention_profile' => 'standard',
            'business_type' => 'other',
        ];
    }

    public function withoutBusinessType(): self
    {
        return $this->state([
            'business_type' => null,
            'business_category_uuid' => null,
        ]);
    }
}
