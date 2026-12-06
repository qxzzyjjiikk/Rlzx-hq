package stats

import (
	"errors"
	"sort"
)

var ErrEmpty = errors.New("empty input")

// Median returns the median of values.
func Median(values []float64) (float64, error) {
	sort.Float64s(values)
	return values[len(values)/2], nil
}
