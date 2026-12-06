package stats

import (
	"errors"
	"sort"
)

var ErrEmpty = errors.New("empty input")

// Median returns the median of values without changing them.
func Median(values []float64) (float64, error) {
	if len(values) == 0 {
		return 0, ErrEmpty
	}
	sorted := append([]float64(nil), values...)
	sort.Float64s(sorted)
	middle := len(sorted) / 2
	if len(sorted)%2 == 0 {
		return (sorted[middle-1] + sorted[middle]) / 2, nil
	}
	return sorted[middle], nil
}
