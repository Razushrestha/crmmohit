<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PlatformIndustry extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_ARCHIVED = 'archived';

    protected $fillable = [
        'key',
        'label',
        'position',
        'is_active',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $model): void {
            if (empty($model->uuid)) {
                $model->uuid = (string) Str::uuid();
            }
        });
    }

    /**
     * Keys from Documents & Categories business registry (ordered).
     *
     * @return list<string>
     */
    public static function registryKeysOrdered(): array
    {
        return static::query()
            ->orderBy('position')
            ->pluck('key')
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Business types that may be selected for new orgs and onboarding (excludes archived).
     *
     * @return list<string>
     */
    public static function activeRegistryKeysOrdered(): array
    {
        return static::query()
            ->where('status', self::STATUS_ACTIVE)
            ->orderBy('position')
            ->pluck('key')
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Whether operators may assign a business type when provisioning a tenant org.
     */
    public static function hasSelectableForNewOrganization(): bool
    {
        return static::query()
            ->where('status', self::STATUS_ACTIVE)
            ->where('is_active', true)
            ->exists();
    }

    /**
     * Resolve `vertical` query params against the registry.
     * Missing or empty query means “all registered verticals”.
     *
     * @return array{registry_empty: bool, verticals: list<string>}
     */
    public static function analyticsFilterFromRequest(Request $request): array
    {
        $registry = self::registryKeysOrdered();
        if ($registry === []) {
            return ['registry_empty' => true, 'verticals' => []];
        }

        $raw = $request->query('vertical');
        $requested = [];
        if (is_array($raw)) {
            foreach ($raw as $item) {
                if (is_string($item) && trim($item) !== '') {
                    $requested[] = trim($item);
                }
            }
        } elseif (is_string($raw) && trim($raw) !== '') {
            foreach (explode(',', $raw) as $part) {
                $t = trim($part);
                if ($t !== '') {
                    $requested[] = $t;
                }
            }
        }

        if ($requested === []) {
            return ['registry_empty' => false, 'verticals' => $registry];
        }

        return [
            'registry_empty' => false,
            'verticals' => array_values(array_intersect($requested, $registry)),
        ];
    }
}

